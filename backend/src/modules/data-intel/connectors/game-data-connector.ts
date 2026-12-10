export type IntelGameSlug = "warzone" | "bf6" | "apex" | "fortnite";

export interface GameDataSourceConfiguration {
  gameSlug: IntelGameSlug;
  sourceSlug: string;
  sourceName: string;
  url: string | null;
  rightsSourceId?: string;
  licenseType: string;
  commercialUseAllowed: boolean;
  licenseReviewed: boolean;
  fetchIntervalMinutes: number;
}

export interface GameDataConnector {
  readonly gameSlug: IntelGameSlug;
  getSourceConfiguration(): GameDataSourceConfiguration;
  fetchRecords(): Promise<readonly unknown[]>;
}
