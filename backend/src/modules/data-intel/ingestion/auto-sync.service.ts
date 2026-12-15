import { randomUUID } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DatabaseService } from "../../../common/database/database.service";
import { ApexConnector } from "../connectors/apex.connector";
import { Bf6Connector } from "../connectors/bf6.connector";
import type {
  GameDataConnector,
  GameDataSourceConfiguration,
  IntelGameSlug,
} from "../connectors/game-data-connector";
import { FortniteConnector } from "../connectors/fortnite.connector";
import { WarzoneConnector } from "../connectors/warzone.connector";
import { FortniteService } from "../../fortnite/fortnite.service";
import { AutoPipelineRepository } from "../publishing/auto-pipeline.repository";
import {
  SourceRightsService,
  type SourceAction,
  type SourceRightsStatus,
} from "../source-rights.service";
import type {
  AutoPipelineSnapshot,
  AutoSyncResult,
  ConnectorSyncStatus,
  ConnectorSyncSummary,
  DataIntelPipelineEntry,
  PipelineEntryInput,
} from "../publishing/pipeline-types";
import {
  validateGameDataRecord,
  validateFortniteMetadataRecord,
  type NormalizedGameRecord,
  type SourceAuthorization,
} from "../validation/guardrail-validator";
import type { FortniteLiveSnapshot } from "../../fortnite/fortnite.types";

const MAX_IN_MEMORY_ENTRIES = 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function displayValue(value: unknown): string | null {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }
  return null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown connector error.";
}

function recordIdentity(
  value: unknown,
  gameSlug: IntelGameSlug,
  runId: string,
  index: number,
  normalizedExternalId: string | null,
): string {
  if (normalizedExternalId !== null) {
    return normalizedExternalId;
  }
  if (
    isRecord(value) &&
    typeof value.externalId === "string" &&
    value.externalId.trim().length > 0
  ) {
    return value.externalId.trim().slice(0, 200);
  }
  return `${gameSlug}:${runId}:${index}`;
}

function entryInput(
  source: GameDataSourceConfiguration,
  rawRecord: unknown,
  gameSlug: IntelGameSlug,
  runId: string,
  index: number,
  authorization: SourceAuthorization,
  forcedQuarantineReason?: string,
): PipelineEntryInput {
  const validation = validateGameDataRecord(
    gameSlug,
    source,
    rawRecord,
    authorization,
  );
  const record = validation.record;
  const rawType = isRecord(rawRecord) ? rawRecord.entityType : undefined;
  const entityType =
    record?.entityType ??
    (rawType === "WEAPON" ||
    rawType === "ATTACHMENT" ||
    rawType === "PATCH_NOTE"
      ? rawType
      : "INVALID");
  const rawName = isRecord(rawRecord) ? rawRecord.name : undefined;
  const entityName =
    record?.name ??
    (typeof rawName === "string" && rawName.trim().length > 0
      ? rawName.trim().slice(0, 160)
      : "UNKNOWN_RECORD");
  const externalId = recordIdentity(
    rawRecord,
    gameSlug,
    runId,
    index,
    record?.externalId ?? null,
  );

  const input: PipelineEntryInput = {
    gameSlug,
    sourceName: source.sourceName,
    licenseType: source.licenseType,
    externalId,
    entityType,
    entityName,
    outcome: validation.outcome,
    quarantineReason:
      validation.outcome === "QUARANTINE" ? validation.reason : null,
    record,
    rawRecord,
  };

  if (forcedQuarantineReason !== undefined) {
    return {
      ...input,
      outcome: "QUARANTINE",
      quarantineReason: forcedQuarantineReason,
    };
  }
  return input;
}

function inMemoryEntry(
  id: string,
  input: PipelineEntryInput,
  createdAt: string,
): DataIntelPipelineEntry {
  return {
    id,
    gameSlug: input.gameSlug,
    sourceName: input.sourceName,
    licenseType: input.licenseType,
    externalId: input.externalId,
    entityType: input.entityType,
    entityName: input.entityName,
    outcome: input.outcome,
    quarantineReason: input.quarantineReason,
    changeType: input.record?.changeType ?? null,
    previousValue: displayValue(input.record?.previousValue),
    proposedValue: displayValue(input.record?.proposedValue),
    createdAt,
  };
}

@Injectable()
export class AutoSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutoSyncService.name);
  private readonly connectors: readonly GameDataConnector[];
  private readonly memorySyncByGame = new Map<IntelGameSlug, ConnectorSyncSummary>();
  private readonly memoryEntries: DataIntelPipelineEntry[] = [];
  private readonly memoryLiveRecords: Record<
    IntelGameSlug,
    Map<string, NormalizedGameRecord>
  > = {
    warzone: new Map(),
    bf6: new Map(),
    apex: new Map(),
    fortnite: new Map(),
  };
  private interval: NodeJS.Timeout | null = null;
  private syncInProgress = false;
  private memoryAutoPublishedCount = 0;
  private memoryQuarantinedCount = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly databaseService: DatabaseService,
    private readonly repository: AutoPipelineRepository,
    private readonly sourceRightsService: SourceRightsService,
    warzoneConnector: WarzoneConnector,
    bf6Connector: Bf6Connector,
    apexConnector: ApexConnector,
    private readonly fortniteConnector: FortniteConnector,
    private readonly fortniteService: FortniteService,
  ) {
    this.connectors = [
      warzoneConnector,
      bf6Connector,
      apexConnector,
      this.fortniteConnector,
    ];
  }

  onModuleInit(): void {
    if (this.configService.get<string>("INTEL_AUTO_SYNC_ENABLED") !== "true") {
      return;
    }

    const intervalMinutes = Number(
      this.configService.get<string>("INTEL_AUTO_SYNC_INTERVAL_MINUTES") ?? "60",
    );
    if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1) {
      throw new Error(
        "INTEL_AUTO_SYNC_INTERVAL_MINUTES must be a positive integer.",
      );
    }

    this.interval = setInterval(() => {
      void this.runAutoSync().catch((error: unknown) => {
        this.logger.error(
          `Scheduled Data Intelligence sync failed: ${errorMessage(error)}`,
        );
      });
    }, intervalMinutes * 60_000);
    this.interval.unref();
  }

  onModuleDestroy(): void {
    if (this.interval !== null) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  async runAutoSync(gameSlug?: IntelGameSlug): Promise<AutoSyncResult> {
    if (this.syncInProgress) {
      throw new ConflictException("A Data Intelligence sync is already running.");
    }

    this.syncInProgress = true;
    const startedAt = new Date().toISOString();
    const targets = gameSlug
      ? this.connectors.filter((connector) => connector.gameSlug === gameSlug)
      : this.connectors;

    try {
      const results: ConnectorSyncSummary[] = [];
      let autoPublishedCount = 0;
      let quarantinedCount = 0;

      for (const connector of targets) {
        const result = await this.syncConnector(connector);
        results.push(result.summary);
        autoPublishedCount += result.summary.autoPublishedCount;
        quarantinedCount += result.summary.quarantinedCount;
      }

      return {
        startedAt,
        completedAt: new Date().toISOString(),
        autoPublishedCount,
        quarantinedCount,
        connectors: results,
      };
    } finally {
      this.syncInProgress = false;
    }
  }

  async getSnapshot(): Promise<AutoPipelineSnapshot> {
    const sources = this.connectors.map((connector) =>
      connector.getSourceConfiguration(),
    );

    if (this.databaseService.isConfigured()) {
      return this.repository.getSnapshot(sources, this.syncInProgress);
    }

    const connectors = sources.map((source) => {
      const previous = this.memorySyncByGame.get(source.gameSlug);
      if (previous) {
        return {
          ...previous,
          status: this.syncInProgress ? "RUNNING" : previous.status,
        };
      }
      return {
        gameSlug: source.gameSlug,
        sourceName: source.sourceName,
        licenseType: source.licenseType,
        commercialUseAllowed: source.commercialUseAllowed,
        licenseReviewed: source.licenseReviewed,
        configured: source.url !== null,
        status: source.url ? "NEVER_SYNCED" : "NOT_CONFIGURED",
        lastSyncAt: null,
        recordsSeen: 0,
        autoPublishedCount: 0,
        quarantinedCount: 0,
        error: null,
      } satisfies ConnectorSyncSummary;
    });

    return {
      executionStatus: this.syncInProgress ? "RUNNING" : "IDLE",
      liveIngestionEnabled: connectors.some(
        (connector) => connector.configured,
      ),
      connectors,
      autoPublishedCount: this.memoryAutoPublishedCount,
      quarantinedCount: this.memoryQuarantinedCount,
      recentEntries: this.memoryEntries.slice(0, 50),
    };
  }

  private async isSourceActionAllowed(
    sourceId: string,
    action: SourceAction,
  ): Promise<boolean> {
    try {
      await this.sourceRightsService.assertSourceActionAllowed(sourceId, action);
      return true;
    } catch (error: unknown) {
      if (error instanceof ForbiddenException) {
        return false;
      }
      throw error;
    }
  }

  private liveCacheTtlSeconds(name: string, fallback: number): number {
    const configuredValue = this.configService
      .get<string>(name)
      ?.trim();
    if (!configuredValue) {
      return fallback;
    }

    const ttlSeconds = Number(configuredValue);
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) {
      throw new Error(`${name} must be a positive integer in seconds.`);
    }
    return ttlSeconds;
  }

  private async syncConnector(
    connector: GameDataConnector,
  ): Promise<{ summary: ConnectorSyncSummary }> {
    const source = connector.getSourceConfiguration();
    const startedAt = Date.now();
    let runId: string = randomUUID();
    let databaseRunStarted = false;
    let recordsSeen = 0;
    let autoPublishedCount = 0;
    let quarantinedCount = 0;
    let fortniteSnapshot: FortniteLiveSnapshot | null = null;
    let rightsCheckCompleted = !source.rightsSourceId;
    let rightsStatus: SourceRightsStatus = "UNVERIFIED";
    let rightsConfirmed = false;
    let canPersistRecords = this.databaseService.isConfigured();
    let canDisplayLiveData = true;
    let canHostImages = true;
    const stagedFortniteRecords: NormalizedGameRecord[] = [];

    try {
      if (this.databaseService.isConfigured()) {
        runId = await this.repository.beginRun(source);
        databaseRunStarted = true;
      }

      if (source.rightsSourceId) {
        const sourceRights = await this.sourceRightsService.getSourceById(
          source.rightsSourceId,
        );
        rightsStatus = sourceRights?.approvalStatus ?? "UNVERIFIED";
        rightsConfirmed =
          sourceRights?.approvalStatus === "APPROVED" &&
          sourceRights.commercialAllowed === true;
        canPersistRecords =
          canPersistRecords &&
          (await this.isSourceActionAllowed(
            source.rightsSourceId,
            "PERSIST_ARCHIVE",
          ));
        canDisplayLiveData = await this.isSourceActionAllowed(
          source.rightsSourceId,
          "LIVE_DISPLAY",
        );
        canHostImages = await this.isSourceActionAllowed(
          source.rightsSourceId,
          "HOST_IMAGES",
        );
        rightsCheckCompleted = true;
        if (!rightsConfirmed) {
          this.logger.warn(
            `Source ${source.rightsSourceId} is not confirmed for publishing (approval=${rightsStatus}); records will be quarantined.`,
          );
        }
        if (!canDisplayLiveData && connector === this.fortniteConnector) {
          this.memoryLiveRecords.fortnite.clear();
          this.fortniteService.clearSnapshot();
        }
        if (!canHostImages && connector === this.fortniteConnector) {
          this.fortniteService.clearMapImages();
        }
        if (this.databaseService.isConfigured() && !canPersistRecords) {
          this.logger.warn(
            `Skipped persistent records for ${source.rightsSourceId}; storage rights are not approved.`,
          );
        }
        if (!canDisplayLiveData) {
          this.logger.warn(
            `Skipped live display for ${source.rightsSourceId}; source rights are blocked.`,
          );
        }
        if (!canHostImages) {
          this.logger.warn(
            `Removed map images for ${source.rightsSourceId}; image-hosting rights are not cleared.`,
          );
        }
      }

      if (!source.url) {
        if (this.databaseService.isConfigured()) {
          await this.repository.finishRun(
            runId,
            "NOT_CONFIGURED",
            0,
            0,
            0,
            null,
          );
        }
        return this.setSummary(source, {
          configured: false,
          status: "NOT_CONFIGURED",
          lastSyncAt: null,
          recordsSeen: 0,
          autoPublishedCount: 0,
          quarantinedCount: 0,
          error: null,
        });
      }

      let records: readonly unknown[];
      if (connector === this.fortniteConnector) {
        const fetched = await this.fortniteConnector.fetchLiveData();
        fortniteSnapshot = fetched.snapshot;
        records = fetched.records;
      } else {
        records = await connector.fetchRecords();
      }
      recordsSeen = records.length;
      let fortniteBatchQuarantineReason: string | undefined;
      if (connector === this.fortniteConnector) {
        const failedRecord = records
          .map((record) =>
            validateFortniteMetadataRecord(
              source,
              record,
              { rightsStatus, rightsConfirmed },
            ),
          )
          .find((validation) => validation.outcome === "QUARANTINE");
        if (failedRecord?.outcome === "QUARANTINE") {
          fortniteBatchQuarantineReason =
            `FORTNITE_SNAPSHOT_GUARDRAIL_FAILED: ${failedRecord.reason}`;
        }
      }

      for (const [index, rawRecord] of records.entries()) {
        const input = entryInput(
          source,
          rawRecord,
          connector.gameSlug,
          runId,
          index,
          { rightsStatus, rightsConfirmed },
          fortniteBatchQuarantineReason,
        );
        const entryId = randomUUID();
        const createdAt = new Date().toISOString();
        if (canPersistRecords) {
          await this.repository.recordEntry(runId, source, input, rightsStatus);
        }
        const retainPipelineEntry =
          connector !== this.fortniteConnector || canPersistRecords;
        if (retainPipelineEntry) {
          this.memoryEntries.unshift(inMemoryEntry(entryId, input, createdAt));
          if (this.memoryEntries.length > MAX_IN_MEMORY_ENTRIES) {
            this.memoryEntries.length = MAX_IN_MEMORY_ENTRIES;
          }
        }
        if (input.outcome === "AUTO_PUBLISHED") {
          if (input.record && canDisplayLiveData) {
            if (connector === this.fortniteConnector) {
              if (canPersistRecords) {
                stagedFortniteRecords.push(input.record);
              }
            } else {
              this.memoryLiveRecords[input.gameSlug].set(
                `${source.sourceSlug}:${input.externalId}`,
                input.record,
              );
            }
          }
          autoPublishedCount += 1;
          this.memoryAutoPublishedCount += 1;
        } else {
          quarantinedCount += 1;
          this.memoryQuarantinedCount += 1;
        }
      }

      const status: ConnectorSyncStatus =
        quarantinedCount > 0 ? "PARTIAL" : "SUCCEEDED";
      if (
        connector === this.fortniteConnector &&
        fortniteSnapshot !== null &&
        quarantinedCount === 0 &&
        autoPublishedCount === records.length &&
        canDisplayLiveData
      ) {
        this.memoryLiveRecords.fortnite.clear();
        const publishableSnapshot: FortniteLiveSnapshot = {
          ...fortniteSnapshot,
          mapImages: canHostImages ? fortniteSnapshot.mapImages : null,
        };
        if (canPersistRecords) {
          for (const record of stagedFortniteRecords) {
            this.memoryLiveRecords.fortnite.set(
              `${source.sourceSlug}:${record.externalId}`,
              record,
            );
          }
          this.fortniteService.publishSnapshot(publishableSnapshot);
        } else {
          this.fortniteService.publishLiveSnapshot(publishableSnapshot, {
            map: this.liveCacheTtlSeconds("LIVE_CACHE_TTL_MAP_SECONDS", 900),
            news: this.liveCacheTtlSeconds("LIVE_CACHE_TTL_NEWS_SECONDS", 600),
            default: this.liveCacheTtlSeconds(
              "LIVE_CACHE_TTL_DEFAULT_SECONDS",
              300,
            ),
          });
        }
      }
      if (this.databaseService.isConfigured()) {
        await this.repository.finishRun(
          runId,
          status,
          recordsSeen,
          autoPublishedCount,
          quarantinedCount,
          null,
        );
      }
      return this.setSummary(
        source,
        {
          configured: true,
          status,
          lastSyncAt: new Date().toISOString(),
          recordsSeen,
          autoPublishedCount,
          quarantinedCount,
          error: null,
        },
        {
          commercialUseAllowed: rightsConfirmed && source.commercialUseAllowed,
          licenseReviewed: rightsConfirmed && source.licenseReviewed,
        },
      );
    } catch (error: unknown) {
      const message = errorMessage(error);
      this.logger.error(
        `Auto-sync failed for ${connector.gameSlug}: ${message}`,
      );
      if (connector === this.fortniteConnector) {
        if (!rightsCheckCompleted) {
          this.memoryLiveRecords.fortnite.clear();
          this.fortniteService.clearSnapshot();
        }
        await this.recordFortniteFailure(
          source,
          runId,
          message,
          quarantinedCount,
        );
        quarantinedCount += 1;
      }
      if (databaseRunStarted) {
        try {
          await this.repository.finishRun(
            runId,
            "FAILED",
            recordsSeen,
            autoPublishedCount,
            quarantinedCount,
            message,
          );
        } catch (persistenceError: unknown) {
          const persistenceMessage = errorMessage(persistenceError);
          this.logger.error(
            `Could not persist failed sync status for ${connector.gameSlug}: ${persistenceMessage}`,
          );
        }
      }
      return this.setSummary(source, {
        configured: source.url !== null,
        status: "FAILED",
        lastSyncAt: new Date().toISOString(),
        recordsSeen,
        autoPublishedCount,
        quarantinedCount,
        error: message,
      });
    } finally {
      this.logger.log(
        `${connector.gameSlug} sync finished in ${Date.now() - startedAt}ms.`,
      );
    }
  }

  private async recordFortniteFailure(
    source: GameDataSourceConfiguration,
    runId: string,
    message: string,
    existingQuarantineCount: number,
  ): Promise<void> {
    const input: PipelineEntryInput = {
      gameSlug: "fortnite",
      sourceName: source.sourceName,
      licenseType: source.licenseType,
      externalId: `fortnite:sync-failure:${runId}`,
      entityType: "INVALID",
      entityName: "Fortnite source snapshot",
      outcome: "QUARANTINE",
      quarantineReason: `SOURCE_FETCH_OR_PUBLISH_FAILED: ${message}`.slice(0, 1000),
      record: null,
      rawRecord: { error: message },
    };

    if (this.databaseService.isConfigured()) {
      try {
        const rights = source.rightsSourceId
          ? await this.sourceRightsService.getSourceById(source.rightsSourceId)
          : null;
        const rightsStatus = rights?.approvalStatus ?? "UNVERIFIED";
        const canPersist =
          !source.rightsSourceId ||
          (await this.isSourceActionAllowed(
            source.rightsSourceId,
            "PERSIST_ARCHIVE",
          ));
        if (canPersist) {
          await this.repository.recordEntry(
            runId,
            source,
            input,
            rightsStatus,
          );
        } else {
          this.logger.warn(
            `Skipped persistent Fortnite failure details for ${source.rightsSourceId}; storage rights are not approved.`,
          );
        }
      } catch (error: unknown) {
        this.logger.error(
          `Could not persist Fortnite quarantine entry: ${errorMessage(error)}`,
        );
      }
    }

    const entry = inMemoryEntry(randomUUID(), input, new Date().toISOString());
    this.memoryEntries.unshift(entry);
    if (this.memoryEntries.length > MAX_IN_MEMORY_ENTRIES) {
      this.memoryEntries.length = MAX_IN_MEMORY_ENTRIES;
    }
    this.memoryQuarantinedCount += 1;
    if (existingQuarantineCount > 0) {
      this.logger.warn(
        "A Fortnite sync failed after one or more quarantine entries were recorded.",
      );
    }
  }

  private setSummary(
    source: GameDataSourceConfiguration,
    summary: Omit<
      ConnectorSyncSummary,
      | "gameSlug"
      | "sourceName"
      | "licenseType"
      | "commercialUseAllowed"
      | "licenseReviewed"
    >,
    licenseOverride?: {
      commercialUseAllowed: boolean;
      licenseReviewed: boolean;
    },
  ): { summary: ConnectorSyncSummary } {
    const completeSummary: ConnectorSyncSummary = {
      gameSlug: source.gameSlug,
      sourceName: source.sourceName,
      licenseType: source.licenseType,
      commercialUseAllowed:
        licenseOverride?.commercialUseAllowed ??
        source.commercialUseAllowed,
      licenseReviewed:
        licenseOverride?.licenseReviewed ?? source.licenseReviewed,
      ...summary,
    };
    this.memorySyncByGame.set(source.gameSlug, completeSummary);
    return { summary: completeSummary };
  }
}
