import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  FortnitePlayerStatsLine,
  FortnitePlayerStatsResponse,
  FortniteStatsMode,
} from "./fortnite.types";

const STATS_ENDPOINT = "https://fortnite-api.com/v2/stats/br/v2";
const FETCH_TIMEOUT_MS = 6_000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 500;

interface JsonRecord {
  [key: string]: unknown;
}

interface CachedStats {
  expiresAt: number;
  value: FortnitePlayerStatsResponse;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function parseStatsLine(value: unknown): FortnitePlayerStatsLine | null {
  if (!isRecord(value)) {
    return null;
  }
  const { wins, winRate, kd, matches, kills } = value;
  if (
    !isFiniteNumber(wins) ||
    !isFiniteNumber(winRate) ||
    !isFiniteNumber(kd) ||
    !isFiniteNumber(matches) ||
    !isFiniteNumber(kills)
  ) {
    return null;
  }
  return { wins, winRate, kd, matches, kills };
}

function parseStatsResponse(payload: unknown): FortnitePlayerStatsResponse {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new BadGatewayException("Fortnite stats returned an invalid response.");
  }
  const data = payload.data;
  const account = isRecord(data.account) ? data.account : null;
  const accountName =
    typeof account?.name === "string" ? account.name.trim() : "";
  const stats = isRecord(data.stats) ? data.stats : null;
  const allStats = stats && isRecord(stats.all) ? stats.all : null;
  const overall = parseStatsLine(allStats?.overall);

  if (accountName.length === 0 || !overall) {
    throw new BadGatewayException("Fortnite stats returned an invalid response.");
  }

  const battlePass = isRecord(data.battlePass) ? data.battlePass : null;
  const level =
    battlePass && isFiniteNumber(battlePass.level) ? battlePass.level : null;
  const modes: Partial<Record<FortniteStatsMode, FortnitePlayerStatsLine>> = {};
  for (const mode of ["solo", "duo", "squad"] as const) {
    const modeStats = parseStatsLine(allStats?.[mode]);
    if (modeStats) {
      modes[mode] = modeStats;
    }
  }

  return { accountName, level, overall, modes };
}

@Injectable()
export class FortniteStatsService {
  private readonly cache = new Map<string, CachedStats>();

  constructor(private readonly configService: ConfigService) {}

  async getPlayerStats(
    rawName: unknown,
    rawAccountType: unknown,
  ): Promise<FortnitePlayerStatsResponse> {
    const name = typeof rawName === "string" ? rawName.trim() : "";
    if (name.length === 0 || name.length > 80) {
      throw new BadRequestException(
        "A player name between 1 and 80 characters is required.",
      );
    }

    const accountType =
      rawAccountType === undefined || rawAccountType === ""
        ? "epic"
        : rawAccountType;
    if (
      accountType !== "epic" &&
      accountType !== "psn" &&
      accountType !== "xbl"
    ) {
      throw new BadRequestException(
        "accountType must be epic, psn, or xbl.",
      );
    }

    const apiKey =
      this.configService.get<string>("FORTNITE_API_KEY")?.trim() ||
      this.configService.get<string>("API_FORTNITE_KEY")?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        "Fortnite player stats are not configured.",
      );
    }

    const cacheKey = `${accountType}:${name.toLocaleLowerCase("en-US")}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
    this.cache.delete(cacheKey);

    const url = new URL(STATS_ENDPOINT);
    url.searchParams.set("name", name);
    url.searchParams.set("accountType", accountType);

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          accept: "application/json",
          Authorization: apiKey,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error && error.name === "TimeoutError"
          ? "Fortnite stats request timed out."
          : "Fortnite stats service is unavailable.";
      throw new BadGatewayException(message);
    }

    if (response.status === 404) {
      throw new NotFoundException("Fortnite player was not found.");
    }
    if (response.status === 403) {
      throw new ForbiddenException("The Fortnite player profile is private.");
    }

    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > MAX_RESPONSE_BYTES) {
      throw new BadGatewayException("Fortnite stats response is too large.");
    }

    let payload: unknown;
    try {
      const text = await response.text();
      if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
        throw new BadGatewayException("Fortnite stats response is too large.");
      }
      payload = JSON.parse(text) as unknown;
    } catch (error: unknown) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      throw new BadGatewayException("Fortnite stats returned invalid JSON.");
    }

    const apiStatus =
      isRecord(payload) && typeof payload.status === "number"
        ? payload.status
        : response.status;
    if (apiStatus === 404) {
      throw new NotFoundException("Fortnite player was not found.");
    }
    if (apiStatus === 403) {
      throw new ForbiddenException("The Fortnite player profile is private.");
    }
    if (!response.ok || apiStatus !== 200) {
      throw new BadGatewayException("Fortnite stats service returned an error.");
    }

    const stats = parseStatsResponse(payload);
    this.cache.set(cacheKey, {
      value: stats,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    this.pruneCache();
    return stats;
  }

  private pruneCache(): void {
    const now = Date.now();
    for (const [key, cached] of this.cache) {
      if (cached.expiresAt <= now) {
        this.cache.delete(key);
      }
    }
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) {
        return;
      }
      this.cache.delete(oldestKey);
    }
  }
}
