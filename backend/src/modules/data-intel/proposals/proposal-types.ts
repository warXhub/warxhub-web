import { DATA_QUALITY_STATUSES } from "../validation/quality-status";

export const DATA_INTEL_GAME_SLUGS = [
  "warzone",
  "bf6",
  "apex",
  "fortnite",
] as const;

export const DATA_INTEL_ENTITY_TYPES = [
  "WEAPON",
  "ATTACHMENT",
  "PATCH_NOTE",
] as const;

export const DATA_INTEL_CHANGE_TYPES = [
  "BUFF",
  "NERF",
  "ADJUSTED",
  "NEW",
] as const;

export const DATA_INTEL_REVIEW_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
] as const;

export const DATA_INTEL_DECISIONS = ["APPROVED", "REJECTED"] as const;

export type DataIntelGameSlug = (typeof DATA_INTEL_GAME_SLUGS)[number];
export type DataIntelEntityType = (typeof DATA_INTEL_ENTITY_TYPES)[number];
export type DataIntelChangeType = (typeof DATA_INTEL_CHANGE_TYPES)[number];
export type DataIntelReviewStatus =
  (typeof DATA_INTEL_REVIEW_STATUSES)[number];
export type DataIntelDecision = (typeof DATA_INTEL_DECISIONS)[number];
export type DataIntelQualityStatus = (typeof DATA_QUALITY_STATUSES)[number];
export type EditorialActorType = "EDITORIAL_HUMAN";

export interface LocalizedProposalText {
  de: string;
  en: string;
}

export interface DataIntelProposal {
  id: string;
  gameSlug: DataIntelGameSlug;
  entityType: DataIntelEntityType;
  entityName: string;
  changeType: DataIntelChangeType;
  previousValue: string;
  proposedValue: string;
  sourceName: string | null;
  licenseType: string | null;
  qualityStatus: DataIntelQualityStatus;
  aiSummary: LocalizedProposalText;
  aiConfidence: number;
  reviewStatus: DataIntelReviewStatus;
  createdAt: string;
  isExample: boolean;
  reviewedAt: string | null;
  reviewerNote: string | null;
}

export interface DataIntelDecisionResult {
  proposal: DataIntelProposal;
  actorType: EditorialActorType;
  reviewedAt: string;
  reviewerNote: string | null;
  publicationLogId: string | null;
}
