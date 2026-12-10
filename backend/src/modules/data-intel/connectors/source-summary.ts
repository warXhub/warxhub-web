export interface DataSourceSummary {
  id: string;
  slug: string;
  name: string;
  sourceType: string;
  licenseType: string;
  licenseReviewStatus: string;
  commercialUseAllowed: boolean;
  fetchIntervalMinutes: number;
  status: string;
}
