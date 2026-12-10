export const DATA_QUALITY_STATUSES = [
  "SOURCE_CONFIRMED",
  "MULTI_SOURCE_CONFIRMED",
  "AI_ESTIMATE",
  "EDITORIAL_APPROVED",
] as const;

export type DataQualityStatus = (typeof DATA_QUALITY_STATUSES)[number];
