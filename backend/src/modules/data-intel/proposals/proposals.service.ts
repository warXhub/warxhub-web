import { createHash, randomUUID } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { PoolClient, QueryResultRow } from "pg";
import { DatabaseService } from "../../../common/database/database.service";
import { DATA_QUALITY_STATUSES } from "../validation/quality-status";
import { DATA_INTEL_PROPOSAL_SEED } from "./proposal-seed";
import {
  DATA_INTEL_CHANGE_TYPES,
  DATA_INTEL_ENTITY_TYPES,
  type DataIntelChangeType,
  type DataIntelDecision,
  type DataIntelDecisionResult,
  type DataIntelEntityType,
  type DataIntelGameSlug,
  type DataIntelProposal,
  type DataIntelQualityStatus,
  type DataIntelReviewStatus,
  type EditorialActorType,
  type LocalizedProposalText,
} from "./proposal-types";

interface DataIntelProposalRow extends QueryResultRow {
  id: string;
  game_slug: string;
  record_type: string;
  proposal_type: string;
  current_data: unknown;
  proposed_data: unknown;
  proposal_summary: unknown;
  proposal_status: string;
  created_at: Date | string;
  normalized_record_id: string | null;
  quality_status: string | null;
  source_name: string | null;
  license_type: string | null;
  license_review_status: string | null;
  schema_name: string;
  ai_analysis: unknown;
  ai_confidence: string | number | null;
  reviewed_at: Date | string | null;
  reviewer_note: string | null;
}

interface ReviewerRoleRow extends QueryResultRow {
  role: "EDITOR" | "ADMIN";
}

interface DecisionRow extends QueryResultRow {
  id: string;
  created_at: Date | string;
}

interface PublicationLogRow extends QueryResultRow {
  id: string;
}

interface InMemoryPublicationLog {
  id: string;
  proposalId: string;
  decision: DataIntelDecision;
  actorType: EditorialActorType;
  reviewedAt: string;
}

const ACTOR_TYPE: EditorialActorType = "EDITORIAL_HUMAN";
const EDITORIAL_REVIEWER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function getValue(data: unknown, keys: readonly string[]): unknown {
  if (!isRecord(data)) {
    return data;
  }

  for (const key of keys) {
    if (data[key] !== undefined && data[key] !== null) {
      return data[key];
    }
  }
  return data;
}

function displayValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (value === null || value === undefined) {
    return "—";
  }

  return JSON.stringify(value);
}

function isDataIntelGameSlug(value: string): value is DataIntelGameSlug {
  return (
    value === "warzone" ||
    value === "bf6" ||
    value === "apex" ||
    value === "fortnite"
  );
}

function isDataIntelEntityType(value: string): value is DataIntelEntityType {
  return DATA_INTEL_ENTITY_TYPES.some((entityType) => entityType === value);
}

function isDataIntelChangeType(value: unknown): value is DataIntelChangeType {
  return (
    typeof value === "string" &&
    DATA_INTEL_CHANGE_TYPES.some((changeType) => changeType === value)
  );
}

function isDataIntelQualityStatus(
  value: string | null,
): value is DataIntelQualityStatus {
  return (
    value !== null &&
    DATA_QUALITY_STATUSES.some((qualityStatus) => qualityStatus === value)
  );
}

function reviewStatusFromDatabase(status: string): DataIntelReviewStatus {
  if (status === "APPROVED" || status === "PUBLISHED") {
    return "APPROVED";
  }
  if (status === "REJECTED") {
    return "REJECTED";
  }
  return "PENDING";
}

function dateToIsoString(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Data Intelligence proposal has an invalid timestamp.");
  }
  return date.toISOString();
}

function localizedSummary(
  analysis: unknown,
  proposalSummary: unknown,
): LocalizedProposalText {
  const analysisRecord = isRecord(analysis) ? analysis : null;
  const proposalSummaryRecord = isRecord(proposalSummary)
    ? proposalSummary
    : null;
  const summary =
    analysisRecord?.summary ??
    analysisRecord?.aiSummary ??
    proposalSummaryRecord?.aiSummary ??
    proposalSummaryRecord?.summary;

  if (
    isRecord(summary) &&
    typeof summary.de === "string" &&
    typeof summary.en === "string"
  ) {
    return { de: summary.de, en: summary.en };
  }
  if (typeof summary === "string") {
    return { de: summary, en: summary };
  }

  return {
    de: "Keine KI-Einschätzung dokumentiert.",
    en: "No AI assessment has been recorded.",
  };
}

function mapDatabaseProposal(row: DataIntelProposalRow): DataIntelProposal {
  if (!isDataIntelGameSlug(row.game_slug)) {
    throw new Error(`Unknown game slug in proposal ${row.id}.`);
  }

  const proposedData = isRecord(row.proposed_data) ? row.proposed_data : null;
  const currentData = isRecord(row.current_data) ? row.current_data : null;
  const proposedType = stringValue(proposedData?.entityType) ??
    stringValue(proposedData?.entity_type) ??
    row.record_type.toUpperCase();
  const entityType = isDataIntelEntityType(proposedType)
    ? proposedType
    : proposedType === "PATCH"
      ? "PATCH_NOTE"
      : "PATCH_NOTE";
  const proposedChangeType = proposedData?.changeType ?? proposedData?.change_type;
  const changeType = isDataIntelChangeType(proposedChangeType)
    ? proposedChangeType
    : row.proposal_type === "CREATE"
      ? "NEW"
      : row.proposal_type === "REMOVE"
        ? "NERF"
        : "ADJUSTED";
  const qualityStatus = isDataIntelQualityStatus(row.quality_status)
    ? row.quality_status
    : "AI_ESTIMATE";
  const confidenceValue =
    typeof row.ai_confidence === "string"
      ? Number(row.ai_confidence)
      : row.ai_confidence ?? 0;
  const confidenceRatio =
    Number.isFinite(confidenceValue) && confidenceValue <= 1
      ? confidenceValue * 100
      : confidenceValue;

  return {
    id: row.id,
    gameSlug: row.game_slug,
    entityType,
    entityName:
      stringValue(proposedData?.entityName) ??
      stringValue(proposedData?.entity_name) ??
      stringValue(proposedData?.name) ??
      stringValue(currentData?.entityName) ??
      row.record_type,
    changeType,
    previousValue: displayValue(
      getValue(row.current_data, ["value", "description", "name"]),
    ),
    proposedValue: displayValue(
      getValue(row.proposed_data, ["value", "description", "name"]),
    ),
    sourceName: row.source_name,
    licenseType: row.license_type,
    qualityStatus,
    aiSummary: localizedSummary(row.ai_analysis, row.proposal_summary),
    aiConfidence: Math.max(0, Math.min(100, Math.round(confidenceRatio))),
    reviewStatus: reviewStatusFromDatabase(row.proposal_status),
    createdAt: dateToIsoString(row.created_at),
    isExample: false,
    reviewedAt: row.reviewed_at ? dateToIsoString(row.reviewed_at) : null,
    reviewerNote: row.reviewer_note,
  };
}

const SELECT_PROPOSALS = `
  SELECT
    cp.id::text,
    g.slug AS game_slug,
    cp.record_type,
    cp.proposal_type,
    cp.current_data,
    cp.proposed_data,
    cp.summary AS proposal_summary,
    cp.status AS proposal_status,
    cp.created_at,
    nr.id::text AS normalized_record_id,
    nr.quality_status,
    s.name AS source_name,
    s.license_type,
    s.license_review_status,
    g.schema_name,
    ai.analysis AS ai_analysis,
    ai.confidence_score AS ai_confidence,
    review.created_at AS reviewed_at,
    review.rationale AS reviewer_note
  FROM data_intel.change_proposals AS cp
  JOIN core.games AS g ON g.id = cp.game_id
  LEFT JOIN data_intel.normalized_records AS nr
    ON nr.id = cp.normalized_record_id
  LEFT JOIN data_intel.sources AS s ON s.id = nr.source_id
  LEFT JOIN LATERAL (
    SELECT analysis, confidence_score
    FROM data_intel.ai_analyses
    WHERE change_proposal_id = cp.id
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  ) AS ai ON true
  LEFT JOIN LATERAL (
    SELECT decision, created_at, rationale
    FROM data_intel.review_decisions
    WHERE change_proposal_id = cp.id
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  ) AS review ON true
`;

@Injectable()
export class DataIntelProposalsService {
  private readonly logger = new Logger(DataIntelProposalsService.name);
  private readonly seedProposals = DATA_INTEL_PROPOSAL_SEED.map((proposal) => ({
    ...proposal,
    aiSummary: { ...proposal.aiSummary },
  }));
  private readonly publicationLogs: InMemoryPublicationLog[] = [];
  private readonly reviewerUserId: string | null;

  constructor(
    private readonly databaseService: DatabaseService,
    configService: ConfigService,
  ) {
    const reviewerUserId = configService
      .get<string>("DATA_INTEL_EDITORIAL_REVIEWER_ID")
      ?.trim();
    this.reviewerUserId =
      reviewerUserId && EDITORIAL_REVIEWER_ID_PATTERN.test(reviewerUserId)
        ? reviewerUserId
        : null;
  }

  async getProposals(): Promise<DataIntelProposal[]> {
    if (!this.databaseService.isConfigured()) {
      return this.seedProposals.map((proposal) => ({
        ...proposal,
        aiSummary: { ...proposal.aiSummary },
      }));
    }

    const result = await this.databaseService
      .getPool()
      .query<DataIntelProposalRow>(
        `${SELECT_PROPOSALS}
         WHERE cp.status <> 'WITHDRAWN'
         ORDER BY cp.created_at DESC, cp.id ASC`,
      );
    return result.rows.map(mapDatabaseProposal);
  }

  async decide(
    id: string,
    decision: DataIntelDecision,
    reviewerNote?: string,
  ): Promise<DataIntelDecisionResult> {
    if (decision === "APPROVED") {
      throw new ConflictException(
        "Manual publishing is disabled by auto_with_guardrails; use the guarded sync pipeline.",
      );
    }

    const normalizedNote =
      typeof reviewerNote === "string" && reviewerNote.trim().length > 0
        ? reviewerNote.trim()
        : null;

    if (!this.databaseService.isConfigured()) {
      return this.decideSeedProposal(id, decision, normalizedNote);
    }

    return this.decideDatabaseProposal(id, decision, normalizedNote);
  }

  private decideSeedProposal(
    id: string,
    decision: DataIntelDecision,
    reviewerNote: string | null,
  ): DataIntelDecisionResult {
    const proposal = this.seedProposals.find((item) => item.id === id);
    if (!proposal) {
      throw new NotFoundException("Data Intelligence proposal was not found.");
    }
    if (proposal.reviewStatus !== "PENDING") {
      throw new ConflictException(
        "Data Intelligence proposal has already been reviewed.",
      );
    }

    const reviewedAt = new Date().toISOString();
    proposal.reviewStatus = decision;
    proposal.qualityStatus =
      decision === "APPROVED" ? "EDITORIAL_APPROVED" : proposal.qualityStatus;
    proposal.reviewedAt = reviewedAt;
    proposal.reviewerNote = reviewerNote;

    const publicationLogId = randomUUID();
    this.publicationLogs.push({
      id: publicationLogId,
      proposalId: id,
      decision,
      actorType: ACTOR_TYPE,
      reviewedAt,
    });
    this.logger.log(
      JSON.stringify({
        event: "data_intel.publication_log",
        publicationLogId,
        proposalId: id,
        decision,
        actorType: ACTOR_TYPE,
        reviewedAt,
      }),
    );

    return {
      proposal: {
        ...proposal,
        aiSummary: { ...proposal.aiSummary },
      },
      actorType: ACTOR_TYPE,
      reviewedAt,
      reviewerNote,
      publicationLogId,
    };
  }

  private async decideDatabaseProposal(
    id: string,
    decision: DataIntelDecision,
    reviewerNote: string | null,
  ): Promise<DataIntelDecisionResult> {
    if (!this.reviewerUserId) {
      throw new ServiceUnavailableException(
        "Configure DATA_INTEL_EDITORIAL_REVIEWER_ID with an editorial user UUID before reviewing database proposals.",
      );
    }

    const client = await this.databaseService.getPool().connect();
    try {
      await client.query("BEGIN");
      const proposal = await this.getDatabaseProposalForUpdate(client, id);
      if (!proposal) {
        throw new NotFoundException(
          "Data Intelligence proposal was not found.",
        );
      }
      if (proposal.proposal_status !== "PENDING_REVIEW") {
        throw new ConflictException(
          "Data Intelligence proposal has already been reviewed.",
        );
      }

      const reviewerRole = await this.getEditorialReviewerRole(client);
      if (
        decision === "APPROVED" &&
        proposal.license_review_status !== "APPROVED"
      ) {
        throw new ConflictException(
          "Source license review must be approved before publication.",
        );
      }

      const decisionRow = await this.insertReviewDecision(
        client,
        id,
        decision,
        reviewerRole,
        reviewerNote,
      );
      const nextStatus = decision === "APPROVED" ? "PUBLISHED" : "REJECTED";
      await client.query(
        `UPDATE data_intel.change_proposals
         SET status = $2, updated_at = now()
         WHERE id = $1`,
        [id, nextStatus],
      );

      let publicationLogId: string | null = null;
      if (decision === "APPROVED") {
        if (proposal.normalized_record_id) {
          await client.query(
            `UPDATE data_intel.normalized_records
             SET quality_status = 'EDITORIAL_APPROVED', updated_at = now()
             WHERE id = $1`,
            [proposal.normalized_record_id],
          );
        }

        const targetTable = this.targetTableFor(proposal.record_type);
        const payloadHash = createHash("sha256")
          .update(JSON.stringify(proposal.proposed_data))
          .digest("hex");
        const logResult = await client.query<PublicationLogRow>(
          `INSERT INTO data_intel.publication_logs (
             change_proposal_id, review_decision_id, review_decision,
             published_by, target_schema, target_table,
             published_record_id, payload_hash
           )
           VALUES ($1, $2, 'APPROVED', $3, $4, $5, NULL, $6)
           RETURNING id::text`,
          [
            id,
            decisionRow.id,
            this.reviewerUserId,
            proposal.schema_name,
            targetTable,
            payloadHash,
          ],
        );
        publicationLogId = logResult.rows[0]?.id ?? null;
      }

      await client.query("COMMIT");
      const reviewedAt = dateToIsoString(decisionRow.created_at);
      const updatedProposal = mapDatabaseProposal({
        ...proposal,
        proposal_status: nextStatus,
        quality_status:
          decision === "APPROVED"
            ? "EDITORIAL_APPROVED"
            : proposal.quality_status,
        reviewed_at: decisionRow.created_at,
        reviewer_note: reviewerNote,
      });

      this.logger.log(
        JSON.stringify({
          event:
            decision === "APPROVED"
              ? "data_intel.publication_log"
              : "data_intel.review_decision",
          publicationLogId,
          reviewDecisionId: decisionRow.id,
          proposalId: id,
          decision,
          actorType: ACTOR_TYPE,
          reviewerRole,
          reviewedAt,
        }),
      );

      return {
        proposal: updatedProposal,
        actorType: ACTOR_TYPE,
        reviewedAt,
        reviewerNote,
        publicationLogId,
      };
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async getDatabaseProposalForUpdate(
    client: PoolClient,
    id: string,
  ): Promise<DataIntelProposalRow | null> {
    const result = await client.query<DataIntelProposalRow>(
      `${SELECT_PROPOSALS}
       WHERE cp.id = $1
       FOR UPDATE OF cp`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  private async getEditorialReviewerRole(
    client: PoolClient,
  ): Promise<"EDITOR" | "ADMIN"> {
    if (!this.reviewerUserId) {
      throw new ServiceUnavailableException(
        "Editorial reviewer identity is not configured.",
      );
    }
    const result = await client.query<ReviewerRoleRow>(
      `SELECT role
       FROM core.user_roles
       WHERE user_id = $1
         AND role IN ('EDITOR', 'ADMIN')
       ORDER BY CASE role WHEN 'ADMIN' THEN 0 ELSE 1 END
       LIMIT 1`,
      [this.reviewerUserId],
    );
    const reviewer = result.rows[0];
    if (!reviewer) {
      throw new ForbiddenException(
        "The configured reviewer does not have an editorial role.",
      );
    }
    return reviewer.role;
  }

  private async insertReviewDecision(
    client: PoolClient,
    proposalId: string,
    decision: DataIntelDecision,
    reviewerRole: "EDITOR" | "ADMIN",
    reviewerNote: string | null,
  ): Promise<DecisionRow> {
    if (!this.reviewerUserId) {
      throw new ServiceUnavailableException(
        "Editorial reviewer identity is not configured.",
      );
    }
    const result = await client.query<DecisionRow>(
      `INSERT INTO data_intel.review_decisions (
         change_proposal_id, decision, reviewer_user_id, reviewer_role, rationale
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id::text, created_at`,
      [proposalId, decision, this.reviewerUserId, reviewerRole, reviewerNote],
    );
    const decisionRow = result.rows[0];
    if (!decisionRow) {
      throw new Error("Review decision insert returned no row.");
    }
    return decisionRow;
  }

  private targetTableFor(recordType: string): string {
    const normalizedType = recordType.toUpperCase();
    if (normalizedType === "WEAPON") {
      return "weapons";
    }
    if (normalizedType === "ATTACHMENT") {
      return "attachments";
    }
    if (normalizedType === "PATCH_NOTE" || normalizedType === "PATCH") {
      return "patches";
    }
    throw new ConflictException(
      "The proposal entity type has no configured publication target.",
    );
  }
}
