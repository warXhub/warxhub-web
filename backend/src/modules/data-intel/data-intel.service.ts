import { Injectable } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../common/database/database.service";
import { AI_CAN_PUBLISH } from "./ai-analysis/ai-publish-policy";
import type { DataSourceSummary } from "./connectors/source-summary";
import { DATA_INGESTION_MODE } from "./ingestion/ingestion-mode";
import { AutoSyncService } from "./ingestion/auto-sync.service";
import { DATA_PUBLICATION_RULE } from "./publishing/publication-rule";
import type {
  AutoPipelineSnapshot,
  ConnectorSyncSummary,
  DataIntelPipelineEntry,
} from "./publishing/pipeline-types";
import { DATA_QUALITY_STATUSES } from "./validation/quality-status";

export interface DataIntelStatus extends AutoPipelineSnapshot {
  operatingMode: typeof DATA_INGESTION_MODE;
  publicationRule: typeof DATA_PUBLICATION_RULE;
  aiCanPublish: typeof AI_CAN_PUBLISH;
  sourceRegistryAvailable: boolean;
  qualityStatuses: typeof DATA_QUALITY_STATUSES;
  sourceCount: number;
  sources: DataSourceSummary[];
  connectors: ConnectorSyncSummary[];
  recentEntries: DataIntelPipelineEntry[];
}

interface DataSourceRow extends QueryResultRow {
  id: string;
  slug: string;
  name: string;
  source_type: string;
  license_type: string;
  license_review_status: string;
  commercial_use_allowed: boolean;
  fetch_interval_minutes: number;
  status: string;
}

@Injectable()
export class DataIntelService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly autoSyncService: AutoSyncService,
  ) {}

  async getStatus(): Promise<DataIntelStatus> {
    const sourceRegistryAvailable = this.databaseService.isConfigured();
    const [sources, pipeline] = await Promise.all([
      sourceRegistryAvailable ? this.getConfiguredSources() : Promise.resolve([]),
      this.autoSyncService.getSnapshot(),
    ]);

    return {
      operatingMode: DATA_INGESTION_MODE,
      publicationRule: DATA_PUBLICATION_RULE,
      aiCanPublish: AI_CAN_PUBLISH,
      ...pipeline,
      sourceRegistryAvailable,
      qualityStatuses: DATA_QUALITY_STATUSES,
      sourceCount: sources.length,
      sources,
    };
  }

  private async getConfiguredSources(): Promise<DataSourceSummary[]> {
    const result = await this.databaseService.getPool().query<DataSourceRow>(
      `SELECT id::text, slug, name, source_type, license_type,
              license_review_status, commercial_use_allowed,
              fetch_interval_minutes, status
       FROM data_intel.sources
       ORDER BY name ASC, slug ASC`,
    );

    return result.rows.map((source) => ({
      id: source.id,
      slug: source.slug,
      name: source.name,
      sourceType: source.source_type,
      licenseType: source.license_type,
      licenseReviewStatus: source.license_review_status,
      commercialUseAllowed: source.commercial_use_allowed,
      fetchIntervalMinutes: source.fetch_interval_minutes,
      status: source.status,
    }));
  }
}
