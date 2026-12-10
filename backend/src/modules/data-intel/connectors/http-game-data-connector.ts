import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  GameDataConnector,
  GameDataSourceConfiguration,
  IntelGameSlug,
} from "./game-data-connector";

const MAX_SOURCE_RESPONSE_BYTES = 2 * 1024 * 1024;
const DEFAULT_FETCH_INTERVAL_MINUTES = 60;

@Injectable()
export abstract class HttpGameDataConnector implements GameDataConnector {
  abstract readonly gameSlug: IntelGameSlug;

  protected constructor(
    private readonly configService: ConfigService,
    private readonly envPrefix: string,
    private readonly gameName: string,
  ) {}

  getSourceConfiguration(): GameDataSourceConfiguration {
    const urlValue = this.configService.get<string>(`${this.envPrefix}_URL`);
    const licenseTypeValue = this.configService
      .get<string>(`${this.envPrefix}_LICENSE_TYPE`)
      ?.trim();
    const intervalValue = this.configService.get<string>(
      `${this.envPrefix}_FETCH_INTERVAL_MINUTES`,
    );
    const fetchIntervalMinutes = intervalValue
      ? Number(intervalValue)
      : DEFAULT_FETCH_INTERVAL_MINUTES;

    if (
      !Number.isInteger(fetchIntervalMinutes) ||
      fetchIntervalMinutes < 1
    ) {
      throw new Error(
        `${this.envPrefix}_FETCH_INTERVAL_MINUTES must be a positive integer.`,
      );
    }

    const licenseType = licenseTypeValue || "UNREVIEWED";
    const nonCommercialTerms = /\bNC\b|NON[- ]?COMMERCIAL/i.test(licenseType);

    return {
      gameSlug: this.gameSlug,
      sourceSlug: `${this.gameSlug}-auto-connector`,
      sourceName: `${this.gameName} data connector`,
      url: urlValue?.trim() || null,
      licenseType,
      commercialUseAllowed:
        this.configService.get<string>(
          `${this.envPrefix}_COMMERCIAL_USE_ALLOWED`,
        ) === "true" && !nonCommercialTerms,
      licenseReviewed:
        this.configService.get<string>(`${this.envPrefix}_LICENSE_REVIEWED`) ===
        "true",
      fetchIntervalMinutes,
    };
  }

  async fetchRecords(): Promise<readonly unknown[]> {
    const source = this.getSourceConfiguration();
    if (!source.url) {
      return [];
    }

    const url = new URL(source.url);
    const isLocalHttp =
      url.protocol === "http:" &&
      (url.hostname === "localhost" ||
        url.hostname === "127.0.0.1" ||
        url.hostname === "[::1]");
    if (url.protocol !== "https:" && !isLocalHttp) {
      throw new Error(
        `${this.envPrefix}_URL must use HTTPS (HTTP is allowed only for localhost).`,
      );
    }

    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(
        `${source.sourceName} returned HTTP ${response.status}.`,
      );
    }

    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > MAX_SOURCE_RESPONSE_BYTES) {
      throw new Error(`${source.sourceName} response exceeds the 2 MB limit.`);
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      Array.isArray(payload) ||
      !("records" in payload) ||
      !Array.isArray(payload.records)
    ) {
      throw new Error(
        `${source.sourceName} must return a JSON object with a records array.`,
      );
    }

    return payload.records;
  }
}
