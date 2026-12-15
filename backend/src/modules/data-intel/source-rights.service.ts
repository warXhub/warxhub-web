import { ForbiddenException, Injectable } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../common/database/database.service";

export type SourceApprovalStatus =
  | "APPROVED"
  | "CONDITIONAL"
  | "PENDING"
  | "BLOCKED";
export type SourceAction = "LIVE_DISPLAY" | "PERSIST_ARCHIVE" | "HOST_IMAGES";
export type SourceRightsStatus = SourceApprovalStatus | "UNVERIFIED";

export interface SourceRightsRecord {
  sourceId: string;
  providerName: string;
  sourceUrl: string;
  apiEndpoint: string | null;
  licenseType: string;
  commercialAllowed: boolean;
  storageAllowed: boolean;
  redistributionAllowed: boolean;
  imageHostingAllowed: boolean;
  attributionRequired: boolean;
  derivativeAllowed: boolean;
  retentionLimitHours: number | null;
  evidenceUrl: string | null;
  verifiedAt: string | null;
  approvalStatus: SourceApprovalStatus;
  gameRightsCleared: boolean;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

interface SourceRightsRow extends QueryResultRow {
  source_id: string;
  provider_name: string;
  source_url: string;
  api_endpoint: string | null;
  license_type: string;
  commercial_allowed: boolean;
  storage_allowed: boolean;
  redistribution_allowed: boolean;
  image_hosting_allowed: boolean;
  attribution_required: boolean;
  derivative_allowed: boolean;
  retention_limit_hours: number | null;
  evidence_url: string | null;
  verified_at: Date | string | null;
  approval_status: string;
  game_rights_cleared: boolean;
  notes: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const fallbackSources: readonly SourceRightsRecord[] = [
  {
    sourceId: "epic_fortnite_data_api",
    providerName: "Epic Games",
    sourceUrl: "https://www.epicgames.com/fortnite/",
    apiEndpoint: null,
    licenseType: "Epic Games terms",
    commercialAllowed: true,
    storageAllowed: true,
    redistributionAllowed: false,
    imageHostingAllowed: false,
    attributionRequired: true,
    derivativeAllowed: true,
    retentionLimitHours: null,
    evidenceUrl: "https://www.epicgames.com/site/en-US/tos",
    verifiedAt: null,
    approvalStatus: "APPROVED",
    gameRightsCleared: true,
    notes:
      "Initial rights-matrix seed; keep game-content rights separate from API-data rights.",
    createdAt: null,
    updatedAt: null,
  },
  {
    sourceId: "api_fortnite_com",
    providerName: "Epic Games",
    sourceUrl: "https://api.fortnite.com/",
    apiEndpoint: null,
    licenseType: "Epic Games developer terms",
    commercialAllowed: true,
    storageAllowed: false,
    redistributionAllowed: false,
    imageHostingAllowed: false,
    attributionRequired: true,
    derivativeAllowed: true,
    retentionLimitHours: null,
    evidenceUrl: "https://dev.epicgames.com/docs/fortnite",
    verifiedAt: null,
    approvalStatus: "CONDITIONAL",
    gameRightsCleared: false,
    notes:
      "Initial rights-matrix seed; storage and redistribution remain disabled.",
    createdAt: null,
    updatedAt: null,
  },
  {
    sourceId: "fortnite_api_com",
    providerName: "Fortnite-API.com",
    sourceUrl: "https://fortnite-api.com/",
    apiEndpoint: "https://fortnite-api.com/v1/map",
    licenseType: "Public API Metadata",
    commercialAllowed: false,
    storageAllowed: false,
    redistributionAllowed: false,
    imageHostingAllowed: false,
    attributionRequired: true,
    derivativeAllowed: false,
    retentionLimitHours: null,
    evidenceUrl: "https://fortnite-api.com/",
    verifiedAt: null,
    approvalStatus: "PENDING",
    gameRightsCleared: false,
    notes:
      "Initial rights-matrix seed; pending documented license and game-rights review.",
    createdAt: null,
    updatedAt: null,
  },
];

function isoDate(value: Date | string | null): string | null {
  if (value === null) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Source-rights database row has an invalid timestamp.");
  }
  return date.toISOString();
}

function approvalStatus(value: string): SourceApprovalStatus {
  if (
    value === "APPROVED" ||
    value === "CONDITIONAL" ||
    value === "PENDING" ||
    value === "BLOCKED"
  ) {
    return value;
  }
  throw new Error(`Unknown source approval status in database: ${value}.`);
}

function mapSource(row: SourceRightsRow): SourceRightsRecord {
  return {
    sourceId: row.source_id,
    providerName: row.provider_name,
    sourceUrl: row.source_url,
    apiEndpoint: row.api_endpoint,
    licenseType: row.license_type,
    commercialAllowed: row.commercial_allowed,
    storageAllowed: row.storage_allowed,
    redistributionAllowed: row.redistribution_allowed,
    imageHostingAllowed: row.image_hosting_allowed,
    attributionRequired: row.attribution_required,
    derivativeAllowed: row.derivative_allowed,
    retentionLimitHours: row.retention_limit_hours,
    evidenceUrl: row.evidence_url,
    verifiedAt: isoDate(row.verified_at),
    approvalStatus: approvalStatus(row.approval_status),
    gameRightsCleared: row.game_rights_cleared,
    notes: row.notes,
    createdAt: isoDate(row.created_at),
    updatedAt: isoDate(row.updated_at),
  };
}

const sourceColumns = `source_id, provider_name, source_url, api_endpoint,
  license_type, commercial_allowed, storage_allowed, redistribution_allowed,
  image_hosting_allowed, attribution_required, derivative_allowed,
  retention_limit_hours, evidence_url, verified_at, approval_status,
  game_rights_cleared, notes, created_at, updated_at`;

@Injectable()
export class SourceRightsService {
  constructor(private readonly databaseService: DatabaseService) {}

  async getSources(): Promise<SourceRightsRecord[]> {
    if (!this.databaseService.isConfigured()) {
      return fallbackSources.map((source) => ({ ...source }));
    }

    const result = await this.databaseService
      .getPool()
      .query<SourceRightsRow>(
        `SELECT ${sourceColumns}
         FROM data_intel.data_sources
         ORDER BY source_id ASC`,
      );
    return result.rows.map(mapSource);
  }

  async getSourceById(sourceId: string): Promise<SourceRightsRecord | null> {
    if (!this.databaseService.isConfigured()) {
      return (
        fallbackSources.find((source) => source.sourceId === sourceId) ?? null
      );
    }

    const result = await this.databaseService
      .getPool()
      .query<SourceRightsRow>(
        `SELECT ${sourceColumns}
         FROM data_intel.data_sources
         WHERE source_id = $1`,
        [sourceId],
      );
    const row = result.rows[0];
    return row ? mapSource(row) : null;
  }

  async assertSourceActionAllowed(
    sourceId: string,
    action: SourceAction,
  ): Promise<SourceRightsRecord> {
    if (!this.databaseService.isConfigured()) {
      throw new ForbiddenException(
        `Source-rights registry is not configured; source ${sourceId} is denied for ${action}.`,
      );
    }

    let source: SourceRightsRecord | null;
    try {
      source = await this.getSourceById(sourceId);
    } catch {
      // Fail closed: any database error during a rights lookup denies the action.
      throw new ForbiddenException(
        `Source-rights lookup failed for ${sourceId}; ${action} is denied.`,
      );
    }

    if (!source) {
      throw new ForbiddenException(
        `Source ${sourceId} is not registered in the rights registry; ${action} is denied.`,
      );
    }

    if (source.approvalStatus === "BLOCKED") {
      throw new ForbiddenException(
        `Source ${sourceId} is blocked for ${action}.`,
      );
    }

    if (action === "LIVE_DISPLAY") {
      if (
        source.approvalStatus !== "APPROVED" ||
        source.commercialAllowed !== true
      ) {
        const reason =
          source.approvalStatus === "APPROVED" &&
          source.commercialAllowed !== true
            ? "commercial use has not been approved"
            : `approval status is ${source.approvalStatus}`;
        throw new ForbiddenException(
          `Source ${sourceId} is not cleared for live display (${reason}).`,
        );
      }
    }

    if (action === "PERSIST_ARCHIVE" && !source.storageAllowed) {
      throw new ForbiddenException(
        `Source ${sourceId} does not allow persistent archiving.`,
      );
    }

    if (
      action === "HOST_IMAGES" &&
      (!source.imageHostingAllowed || !source.gameRightsCleared)
    ) {
      throw new ForbiddenException(
        `Source ${sourceId} is not cleared for image hosting.`,
      );
    }

    return source;
  }
}
