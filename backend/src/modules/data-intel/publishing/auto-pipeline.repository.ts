import { Injectable } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../../common/database/database.service";
import type {
  GameDataSourceConfiguration,
  IntelGameSlug,
} from "../connectors/game-data-connector";
import type {
  AutoPipelineSnapshot,
  ConnectorSyncSummary,
  DataIntelPipelineEntry,
  PipelineEntryInput,
} from "./pipeline-types";
import type { ConnectorSyncStatus } from "./pipeline-types";
import {
  SourceRightsService,
  type SourceRightsStatus,
} from "../source-rights.service";

interface SourceRow extends QueryResultRow {
  id: string;
}

interface SyncRunRow extends QueryResultRow {
  game_slug: string;
  source_name: string;
  license_type: string;
  commercial_use_allowed: boolean;
  license_review_status: string;
  configured: boolean;
  status: string;
  completed_at: Date | string | null;
  records_seen: number;
  auto_published_count: number;
  quarantined_count: number;
  error_details: unknown;
}

interface PipelineEntryRow extends QueryResultRow {
  id: string;
  game_slug: string;
  source_name: string;
  license_type: string;
  external_id: string;
  record_type: string;
  entity_name: string;
  outcome: string;
  quarantine_reason: string | null;
  normalized_data: unknown;
  created_at: Date | string;
}

interface CountRow extends QueryResultRow {
  outcome: string;
  count: string;
}

const liveRecordSchemas: Record<IntelGameSlug, string> = {
  warzone: "game_cod",
  bf6: "game_bf",
  apex: "game_apex",
  fortnite: "game_fortnite",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isoDate(value: Date | string | null): string | null {
  if (value === null) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Auto-sync database row has an invalid timestamp.");
  }
  return date.toISOString();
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

function syncStatus(value: string): ConnectorSyncStatus {
  if (
    value === "NOT_CONFIGURED" ||
    value === "NEVER_SYNCED" ||
    value === "RUNNING" ||
    value === "SUCCEEDED" ||
    value === "PARTIAL" ||
    value === "FAILED"
  ) {
    return value;
  }
  throw new Error(`Unknown auto-sync status in database: ${value}.`);
}

function errorMessage(value: unknown): string | null {
  if (!isRecord(value) || typeof value.message !== "string") {
    return null;
  }
  return value.message;
}

function mapEntry(row: PipelineEntryRow): DataIntelPipelineEntry {
  if (
    row.game_slug !== "warzone" &&
    row.game_slug !== "bf6" &&
    row.game_slug !== "apex" &&
    row.game_slug !== "fortnite"
  ) {
    throw new Error(`Unknown game slug in auto-pipeline row ${row.id}.`);
  }
  if (
    row.record_type !== "WEAPON" &&
    row.record_type !== "ATTACHMENT" &&
    row.record_type !== "PATCH_NOTE" &&
    row.record_type !== "INVALID"
  ) {
    throw new Error(`Unknown record type in auto-pipeline row ${row.id}.`);
  }
  if (
    row.outcome !== "AUTO_PUBLISHED" &&
    row.outcome !== "QUARANTINE"
  ) {
    throw new Error(`Unknown pipeline outcome in auto-pipeline row ${row.id}.`);
  }
  const data = isRecord(row.normalized_data) ? row.normalized_data : {};

  return {
    id: row.id,
    gameSlug: row.game_slug,
    sourceName: row.source_name,
    licenseType: row.license_type,
    externalId: row.external_id,
    entityType: row.record_type,
    entityName: row.entity_name,
    outcome: row.outcome,
    quarantineReason: row.quarantine_reason,
    changeType: typeof data.changeType === "string" ? data.changeType : null,
    previousValue: displayValue(data.previousValue),
    proposedValue: displayValue(data.proposedValue),
    createdAt: isoDate(row.created_at) ?? "",
  };
}

function hasNonCommercialTerms(licenseType: string): boolean {
  return /\bNC\b|NON[- ]?COMMERCIAL/i.test(licenseType);
}

@Injectable()
export class AutoPipelineRepository {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly sourceRightsService: SourceRightsService,
  ) {}

  async beginRun(source: GameDataSourceConfiguration): Promise<string> {
    const sourceId = await this.upsertSource(source);
    const result = await this.databaseService.getPool().query<SourceRow>(
      `INSERT INTO data_intel.auto_sync_runs (game_slug, source_id, status)
       VALUES ($1, $2, 'RUNNING')
       RETURNING id::text`,
      [source.gameSlug, sourceId],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error("Auto-sync run insert returned no row.");
    }
    return row.id;
  }

  async finishRun(
    runId: string,
    status: Exclude<ConnectorSyncStatus, "NEVER_SYNCED" | "RUNNING">,
    recordsSeen: number,
    autoPublishedCount: number,
    quarantinedCount: number,
    error: string | null,
  ): Promise<void> {
    await this.databaseService.getPool().query(
      `UPDATE data_intel.auto_sync_runs
       SET status = $2,
           completed_at = now(),
           records_seen = $3,
           auto_published_count = $4,
           quarantined_count = $5,
           error_details = $6::jsonb
       WHERE id = $1`,
      [
        runId,
        status,
        recordsSeen,
        autoPublishedCount,
        quarantinedCount,
        error === null ? null : JSON.stringify({ message: error }),
      ],
    );
  }

  async recordEntry(
    runId: string,
    source: GameDataSourceConfiguration,
    entry: PipelineEntryInput,
    rightsStatus: SourceRightsStatus = "UNVERIFIED",
  ): Promise<void> {
    const legacySourceId = await this.upsertSource(source);
    const sourceId = source.rightsSourceId ?? null;
    const client = await this.databaseService.getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(
        `INSERT INTO data_intel.auto_pipeline_entries (
           run_id, game_slug, legacy_source_id, source_id, rights_status,
           external_id, record_type, entity_name, outcome, normalized_data,
           quarantine_reason
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)`,
        [
          runId,
          entry.gameSlug,
          legacySourceId,
          sourceId,
          rightsStatus,
          entry.externalId,
          entry.entityType,
          entry.entityName,
          entry.outcome,
          JSON.stringify(entry.record ?? entry.rawRecord ?? null),
          entry.quarantineReason,
        ],
      );

      if (entry.outcome === "AUTO_PUBLISHED") {
        if (!entry.record) {
          throw new Error("A published auto-sync entry must have a valid record.");
        }
        if (entry.gameSlug === "fortnite") {
          await client.query(
            `INSERT INTO game_fortnite.auto_published_records (
               legacy_source_id, source_id, rights_status, external_id,
               record_type, entity_name, normalized_data, updated_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, now())
             ON CONFLICT (legacy_source_id, external_id)
             DO UPDATE SET
               source_id = EXCLUDED.source_id,
               rights_status = EXCLUDED.rights_status,
               record_type = EXCLUDED.record_type,
               entity_name = EXCLUDED.entity_name,
               normalized_data = EXCLUDED.normalized_data,
               updated_at = now()`,
            [
              legacySourceId,
              sourceId,
              rightsStatus,
              entry.externalId,
              entry.record.entityType,
              entry.record.name,
              JSON.stringify(entry.record),
            ],
          );
        } else {
          const liveTable = `${liveRecordSchemas[entry.gameSlug]}.auto_published_records`;
          await client.query(
            `INSERT INTO ${liveTable} (
               source_id, external_id, record_type,
               entity_name, normalized_data, updated_at
             )
             VALUES ($1, $2, $3, $4, $5::jsonb, now())
             ON CONFLICT (source_id, external_id)
             DO UPDATE SET
               record_type = EXCLUDED.record_type,
               entity_name = EXCLUDED.entity_name,
               normalized_data = EXCLUDED.normalized_data,
               updated_at = now()`,
            [
              legacySourceId,
              entry.externalId,
              entry.record.entityType,
              entry.record.name,
              JSON.stringify(entry.record),
            ],
          );
        }
      }

      await client.query("COMMIT");
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getSnapshot(
    sources: readonly GameDataSourceConfiguration[],
    isRunning: boolean,
  ): Promise<AutoPipelineSnapshot> {
    const pool = this.databaseService.getPool();
    const [runs, counts, entries] = await Promise.all([
      pool.query<SyncRunRow>(
        `SELECT DISTINCT ON (r.game_slug)
           r.game_slug, s.name AS source_name,
           s.license_type, s.commercial_use_allowed, s.license_review_status,
           (s.base_url IS NOT NULL) AS configured,
           r.status, r.completed_at, r.records_seen,
           r.auto_published_count, r.quarantined_count, r.error_details
         FROM data_intel.auto_sync_runs AS r
         JOIN data_intel.sources AS s ON s.id = r.source_id
         ORDER BY r.game_slug, r.started_at DESC`,
      ),
      pool.query<CountRow>(
        `SELECT outcome, count(*)::text AS count
         FROM data_intel.auto_pipeline_entries
         GROUP BY outcome`,
      ),
      pool.query<PipelineEntryRow>(
        `SELECT e.id::text, e.game_slug, s.name AS source_name,
                s.license_type, e.external_id, e.record_type,
                e.entity_name, e.outcome, e.quarantine_reason,
                e.normalized_data, e.created_at
         FROM data_intel.auto_pipeline_entries AS e
         JOIN data_intel.sources AS s ON s.id = e.legacy_source_id
         ORDER BY e.created_at DESC, e.id DESC
         LIMIT 50`,
      ),
    ]);

    const runByGame = new Map(
      runs.rows.map((row) => [row.game_slug, row] as const),
    );
    const connectors = sources.map((source): ConnectorSyncSummary => {
      const run = runByGame.get(source.gameSlug);
      if (!run) {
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
        };
      }
      if (
        run.game_slug !== "warzone" &&
        run.game_slug !== "bf6" &&
        run.game_slug !== "apex" &&
        run.game_slug !== "fortnite"
      ) {
        throw new Error(`Unknown game slug in auto-sync run: ${run.game_slug}.`);
      }
      return {
        gameSlug: run.game_slug,
        sourceName: run.source_name,
        licenseType: run.license_type,
        commercialUseAllowed: run.commercial_use_allowed,
        licenseReviewed: run.license_review_status === "APPROVED",
        configured: run.configured,
        status: syncStatus(run.status),
        lastSyncAt:
          run.status === "NOT_CONFIGURED" ? null : isoDate(run.completed_at),
        recordsSeen: run.records_seen,
        autoPublishedCount: run.auto_published_count,
        quarantinedCount: run.quarantined_count,
        error: errorMessage(run.error_details),
      };
    });

    const countFor = (outcome: string): number =>
      Number(counts.rows.find((row) => row.outcome === outcome)?.count ?? 0);

    return {
      executionStatus: isRunning ? "RUNNING" : "IDLE",
      liveIngestionEnabled: connectors.some(
        (connector) => connector.configured,
      ),
      connectors,
      autoPublishedCount: countFor("AUTO_PUBLISHED"),
      quarantinedCount: countFor("QUARANTINE"),
      recentEntries: entries.rows.map(mapEntry),
    };
  }

  private async upsertSource(
    source: GameDataSourceConfiguration,
  ): Promise<string> {
    const rightsSource = source.rightsSourceId
      ? await this.sourceRightsService.getSourceById(source.rightsSourceId)
      : null;
    const rightsApproved = source.rightsSourceId
      ? rightsSource?.approvalStatus === "APPROVED"
      : source.licenseReviewed;
    const commercialUseAllowed = source.rightsSourceId
      ? rightsApproved && rightsSource?.commercialAllowed === true
      : source.commercialUseAllowed &&
        !hasNonCommercialTerms(source.licenseType);
    const licenseReviewStatus = rightsApproved
      ? "APPROVED"
      : "PENDING";
    const status =
      source.url && rightsApproved && commercialUseAllowed
        ? "ACTIVE"
        : "PAUSED";
    const result = await this.databaseService.getPool().query<SourceRow>(
      `INSERT INTO data_intel.sources (
         slug, name, source_type, base_url, license_type,
         commercial_use_allowed, license_review_status,
         license_reviewed_at, fetch_interval_minutes, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7,
               CASE WHEN $8 THEN now() ELSE NULL END, $9, $10)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         source_type = EXCLUDED.source_type,
         base_url = EXCLUDED.base_url,
         license_type = EXCLUDED.license_type,
         commercial_use_allowed = EXCLUDED.commercial_use_allowed,
         license_review_status = EXCLUDED.license_review_status,
         license_reviewed_at = CASE
           WHEN EXCLUDED.license_review_status = 'APPROVED'
             THEN COALESCE(data_intel.sources.license_reviewed_at, now())
           ELSE NULL
         END,
         fetch_interval_minutes = EXCLUDED.fetch_interval_minutes,
         status = EXCLUDED.status,
         updated_at = now()
       RETURNING id::text`,
      [
        source.sourceSlug,
        source.sourceName,
        "OTHER",
        source.url,
        source.licenseType,
        commercialUseAllowed,
        licenseReviewStatus,
        rightsApproved,
        source.fetchIntervalMinutes,
        status,
      ],
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error(`Failed to register source ${source.sourceSlug}.`);
    }
    return row.id;
  }
}
