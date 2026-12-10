import type { AutoPipelineOutcome, NormalizedGameRecord } from "../validation/guardrail-validator";
import type { IntelGameSlug } from "../connectors/game-data-connector";

export type ConnectorSyncStatus =
  | "NOT_CONFIGURED"
  | "NEVER_SYNCED"
  | "RUNNING"
  | "SUCCEEDED"
  | "PARTIAL"
  | "FAILED";

export interface ConnectorSyncSummary {
  gameSlug: IntelGameSlug;
  sourceName: string;
  licenseType: string;
  commercialUseAllowed: boolean;
  licenseReviewed: boolean;
  configured: boolean;
  status: ConnectorSyncStatus;
  lastSyncAt: string | null;
  recordsSeen: number;
  autoPublishedCount: number;
  quarantinedCount: number;
  error: string | null;
}

export interface PipelineEntryInput {
  gameSlug: IntelGameSlug;
  sourceName: string;
  licenseType: string;
  externalId: string;
  entityType: "WEAPON" | "ATTACHMENT" | "PATCH_NOTE" | "INVALID";
  entityName: string;
  outcome: AutoPipelineOutcome;
  quarantineReason: string | null;
  record: NormalizedGameRecord | null;
  rawRecord: unknown;
}

export interface DataIntelPipelineEntry {
  id: string;
  gameSlug: IntelGameSlug;
  sourceName: string;
  licenseType: string;
  externalId: string;
  entityType: "WEAPON" | "ATTACHMENT" | "PATCH_NOTE" | "INVALID";
  entityName: string;
  outcome: AutoPipelineOutcome;
  quarantineReason: string | null;
  changeType: string | null;
  previousValue: string | null;
  proposedValue: string | null;
  createdAt: string;
}

export interface AutoPipelineSnapshot {
  executionStatus: "IDLE" | "RUNNING";
  liveIngestionEnabled: boolean;
  connectors: ConnectorSyncSummary[];
  autoPublishedCount: number;
  quarantinedCount: number;
  recentEntries: DataIntelPipelineEntry[];
}

export interface AutoSyncResult {
  startedAt: string;
  completedAt: string;
  autoPublishedCount: number;
  quarantinedCount: number;
  connectors: ConnectorSyncSummary[];
}
