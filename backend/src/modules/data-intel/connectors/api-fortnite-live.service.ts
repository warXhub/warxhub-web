import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash } from "node:crypto";
import { LiveCacheService } from "../cache/live-cache.service";
import { SourceRightsService } from "../source-rights.service";
import { FortniteService } from "../../fortnite/fortnite.service";
import { ApiFortniteConnector, ApiFortniteUpstreamError } from "./api-fortnite.connector";
import { FortniteConnector } from "./fortnite.connector";
import type {
  ApiFortniteBattlePass,
  ApiFortniteCosmetic,
  ApiFortniteEventsData,
  ApiFortniteLiveResponse,
  ApiFortniteMapData,
  ApiFortniteMessageCode,
  ApiFortnitePlayerLookup,
  ApiFortnitePlayerStats,
  ApiFortniteReplay,
  ApiFortniteReplayTracksData,
  ApiFortniteShopFilters,
  ApiFortniteShop3dData,
  ApiFortniteShopOffer,
  ApiFortniteStudioEntry,
  ApiFortniteStudioToolsData,
  ApiFortniteWeapon,
  ApiFortniteWeaponFilters,
} from "./api-fortnite.types";

const SOURCE_ID = "api_fortnite_com";

interface CachePolicy {
  env: string;
  fallbackSeconds: number;
}

interface CachedEndpointData<T> {
  status: "LIVE" | "TIER_LOCKED" | "UNAVAILABLE";
  data: T;
}

const CACHE_POLICIES = {
  map: { env: "LIVE_CACHE_TTL_MAP_SECONDS", fallbackSeconds: 900 },
  weapons: { env: "LIVE_CACHE_TTL_WEAPONS_SECONDS", fallbackSeconds: 300 },
  shop: { env: "LIVE_CACHE_TTL_SHOP_SECONDS", fallbackSeconds: 300 },
  battlePass: {
    env: "LIVE_CACHE_TTL_BATTLEPASS_SECONDS",
    fallbackSeconds: 1800,
  },
  cosmetics: {
    env: "LIVE_CACHE_TTL_COSMETICS_SECONDS",
    fallbackSeconds: 3600,
  },
  shop3d: { env: "LIVE_CACHE_TTL_SHOP_3D_SECONDS", fallbackSeconds: 900 },
  playerStats: {
    env: "LIVE_CACHE_TTL_PLAYER_STATS_SECONDS",
    fallbackSeconds: 300,
  },
  replays: { env: "LIVE_CACHE_TTL_REPLAYS_SECONDS", fallbackSeconds: 900 },
  replayTracks: {
    env: "LIVE_CACHE_TTL_REPLAY_TRACKS_SECONDS",
    fallbackSeconds: 600,
  },
  events: { env: "LIVE_CACHE_TTL_EVENTS_SECONDS", fallbackSeconds: 600 },
  marshal: {
    env: "LIVE_CACHE_TTL_STUDIO_MARSHAL_SECONDS",
    fallbackSeconds: 1800,
  },
  uefnAssets: {
    env: "LIVE_CACHE_TTL_STUDIO_UEFN_SECONDS",
    fallbackSeconds: 3600,
  },
  uiPackages: {
    env: "LIVE_CACHE_TTL_STUDIO_UI_SECONDS",
    fallbackSeconds: 1800,
  },
} satisfies Record<string, CachePolicy>;

@Injectable()
export class ApiFortniteLiveService {
  constructor(
    private readonly configService: ConfigService,
    private readonly connector: ApiFortniteConnector,
    private readonly sourceRightsService: SourceRightsService,
    private readonly liveCacheService: LiveCacheService,
    private readonly fortniteService: FortniteService,
    private readonly fortniteConnector: FortniteConnector,
  ) {}

  async getMap(mode?: string): Promise<ApiFortniteLiveResponse<ApiFortniteMapData>> {
    const normalizedMode = this.optionalValue(mode, "mode") ?? "br";
    const primary = await this.getLiveData(
      "map",
      this.cacheKey("map", normalizedMode.toLowerCase()),
      CACHE_POLICIES.map,
      { mode: normalizedMode, worldBounds: null, imageDimensions: null, pois: [] },
      () => this.connector.fetchMap(normalizedMode),
    );
    if (primary.status === "LIVE" && primary.data.pois.length > 0) {
      return primary;
    }

    const fallback = await this.getFallbackMapFromPublicPois(normalizedMode);
    return fallback ?? primary;
  }

  getWeapons(
    filters: ApiFortniteWeaponFilters,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteWeapon[]>> {
    const normalized = {
      type: this.optionalValue(filters.type, "type"),
      rarity: this.optionalValue(filters.rarity, "rarity"),
      search: this.optionalValue(filters.search, "search"),
    };
    return this.getLiveData(
      "weapons",
      this.cacheKey("weapons", normalized),
      CACHE_POLICIES.weapons,
      [],
      () => this.connector.fetchWeapons(normalized),
    );
  }

  getShop(
    filters: ApiFortniteShopFilters,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteShopOffer[]>> {
    const normalized = {
      type: this.optionalValue(filters.type, "type"),
      rarity: this.optionalValue(filters.rarity, "rarity"),
      section: this.optionalValue(filters.section, "section"),
      search: this.optionalValue(filters.search, "search"),
      lang: this.optionalValue(filters.lang, "lang"),
    };
    return this.getLiveData(
      "shop",
      this.cacheKey("shop", normalized),
      CACHE_POLICIES.shop,
      [],
      () => this.connector.fetchShop(normalized),
    );
  }

  getBattlePass(
    lang?: string,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteBattlePass>> {
    const normalizedLang = this.optionalValue(lang, "lang") ?? "en";
    return this.getLiveData(
      "battlepass",
      this.cacheKey("battlepass", normalizedLang),
      CACHE_POLICIES.battlePass,
      { season: null, title: null, items: [] },
      () => this.connector.fetchBattlePass(normalizedLang),
    );
  }

  getCosmetics(
    search?: string,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteCosmetic[]>> {
    const normalizedSearch = this.optionalValue(search, "search");
    return this.getLiveData(
      "cosmetics",
      this.cacheKey("cosmetics", normalizedSearch ?? "all"),
      CACHE_POLICIES.cosmetics,
      [],
      () => this.connector.fetchCosmetics(normalizedSearch),
    );
  }

  getCosmetic(id: string): Promise<ApiFortniteLiveResponse<ApiFortniteCosmetic | null>> {
    const normalizedId = this.requiredValue(id, "id", 120);
    return this.getLiveData(
      "cosmetic",
      this.cacheKey("cosmetic", normalizedId),
      CACHE_POLICIES.cosmetics,
      null,
      () => this.connector.fetchCosmetic(normalizedId),
    );
  }

  getShop3dModels(): Promise<ApiFortniteLiveResponse<ApiFortniteShop3dData>> {
    return this.getLiveData(
      "shop-3d",
      this.cacheKey("shop-3d", "current"),
      CACHE_POLICIES.shop3d,
      { models: [], assetRightsStatus: "RESTRICTED" },
      async () => {
        const models = await this.connector.fetchShop3dModels();
        const canExposeModelReferences = await this.canExposeModelReferences();
        return {
          assetRightsStatus: canExposeModelReferences
            ? "CLEARED"
            : "RESTRICTED",
          models: models.map((model) => {
            if (!model.assetUrl) {
              return model;
            }
            return canExposeModelReferences
              ? model
              : {
                  ...model,
                  assetUrl: null,
                  assetUrlStatus: "RIGHTS_RESTRICTED" as const,
                };
          }),
        };
      },
    );
  }

  getPlayerStats(
    lookup: ApiFortnitePlayerLookup,
  ): Promise<ApiFortniteLiveResponse<ApiFortnitePlayerStats | null>> {
    const displayName = this.optionalValue(lookup.displayName, "displayName");
    const accountId = this.optionalValue(lookup.accountId, "accountId");
    if ((displayName === undefined) === (accountId === undefined)) {
      throw new BadRequestException(
        "Provide exactly one of displayName or accountId.",
      );
    }
    const normalizedLookup = displayName ? { displayName } : { accountId };
    const normalizedValue = displayName ?? accountId ?? "";
    return this.getLiveData(
      "player-stats",
      this.cacheKey("player-stats", normalizedValue.toLowerCase()),
      CACHE_POLICIES.playerStats,
      null,
      () => this.connector.fetchPlayerStats(normalizedLookup),
    );
  }

  getReplay(matchId: string): Promise<ApiFortniteLiveResponse<ApiFortniteReplay | null>> {
    const normalizedId = this.requiredValue(matchId, "matchId", 120);
    return this.getLiveData(
      "replay",
      this.cacheKey("replay", normalizedId),
      CACHE_POLICIES.replays,
      null,
      () => this.connector.fetchReplay(normalizedId),
    );
  }

  getReplayTracks(
    matchId: string,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteReplayTracksData | null>> {
    const normalizedId = this.requiredValue(matchId, "matchId", 120);
    return this.getLiveData(
      "replay-tracks",
      this.cacheKey("replay-tracks", normalizedId),
      CACHE_POLICIES.replayTracks,
      null,
      () => this.connector.fetchReplayTracks(normalizedId),
    );
  }

  async getStudioTools(): Promise<
    ApiFortniteLiveResponse<ApiFortniteStudioToolsData>
  > {
    const emptyEntries: ApiFortniteStudioEntry[] = [];
    const [marshal, uefn, uiPackages] = await Promise.all([
      this.getLiveData(
        "studio-marshal",
        this.cacheKey("studio-marshal", "current"),
        CACHE_POLICIES.marshal,
        emptyEntries,
        () => this.connector.fetchMarshalTools(),
      ),
      this.getLiveData(
        "studio-uefn",
        this.cacheKey("studio-uefn", "current"),
        CACHE_POLICIES.uefnAssets,
        emptyEntries,
        () => this.connector.fetchUefnAssets(),
      ),
      this.getLiveData(
        "studio-ui-packages",
        this.cacheKey("studio-ui-packages", "current"),
        CACHE_POLICIES.uiPackages,
        emptyEntries,
        () => this.connector.fetchUiPackages(),
      ),
    ]);
    const statuses = [marshal.status, uefn.status, uiPackages.status];
    const status: ApiFortniteLiveResponse<ApiFortniteStudioToolsData>["status"] =
      statuses.includes("LIVE")
        ? "LIVE"
        : statuses.every((item) => item === "NOT_CONFIGURED")
          ? "NOT_CONFIGURED"
          : statuses.includes("TIER_LOCKED")
            ? "TIER_LOCKED"
            : "UNAVAILABLE";
    const timestamps = [
      marshal.cachedAt,
      uefn.cachedAt,
      uiPackages.cachedAt,
    ].filter((value): value is string => value !== null);
    const expirations = [
      marshal.expiresAt,
      uefn.expiresAt,
      uiPackages.expiresAt,
    ].filter((value): value is string => value !== null);
    return this.response(
      status,
      { marshal, uefn, uiPackages },
      timestamps.sort()[0] ?? null,
      expirations.sort()[0] ?? null,
    );
  }

  getEvents(
    eventId?: string,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteEventsData>> {
    const normalizedEventId = this.optionalValue(eventId, "eventId");
    return this.getLiveData(
      "events",
      this.cacheKey("events", normalizedEventId ?? "global"),
      CACHE_POLICIES.events,
      {
        events: [],
        selectedEventId: normalizedEventId ?? null,
        leaderboardStatus: normalizedEventId
          ? "UNAVAILABLE"
          : "NOT_REQUESTED",
        leaderboard: [],
      },
      () => this.connector.fetchEvents(normalizedEventId),
    );
  }

  private async getLiveData<T>(
    area: string,
    key: string,
    policy: CachePolicy,
    emptyData: T,
    fetchData: () => Promise<T>,
  ): Promise<ApiFortniteLiveResponse<T>> {
    try {
      await this.sourceRightsService.assertSourceActionAllowed(
        SOURCE_ID,
        "LIVE_DISPLAY",
      );
    } catch (error: unknown) {
      if (error instanceof ForbiddenException) {
        // Fail closed: the rights registry denies live display for this source.
        // Return a controlled blocked payload and never write it to the cache.
        return this.response(
          "UNAVAILABLE",
          emptyData,
          null,
          null,
          "RIGHTS_NOT_CLEARED",
        );
      }
      throw error;
    }

    if (!this.connector.isConfigured()) {
      return this.response("NOT_CONFIGURED", emptyData, null, null);
    }

    const cached = this.liveCacheService.get<CachedEndpointData<T>>(key);
    if (cached) {
      return this.response(
        cached.value.status,
        cached.value.data,
        cached.cachedAt,
        cached.expiresAt,
      );
    }

    const ttlSeconds = this.ttlSeconds(policy.env, policy.fallbackSeconds);
    try {
      const data = await fetchData();
      return this.cacheResponse(key, ttlSeconds, "LIVE", data);
    } catch (error: unknown) {
      if (error instanceof ApiFortniteUpstreamError) {
        return this.cacheResponse(
          key,
          ttlSeconds,
          error.tierLocked ? "TIER_LOCKED" : "UNAVAILABLE",
          emptyData,
        );
      }
      throw error;
    }
  }

  private cacheResponse<T>(
    key: string,
    ttlSeconds: number,
    status: CachedEndpointData<T>["status"],
    data: T,
  ): ApiFortniteLiveResponse<T> {
    this.liveCacheService.set(key, { status, data }, ttlSeconds);
    const cached = this.liveCacheService.get<CachedEndpointData<T>>(key);
    if (!cached) {
      throw new Error("Live cache entry expired immediately after insertion.");
    }
    return this.response(
      cached.value.status,
      cached.value.data,
      cached.cachedAt,
      cached.expiresAt,
    );
  }

  private response<T>(
    status: ApiFortniteLiveResponse<T>["status"],
    data: T,
    cachedAt: string | null,
    expiresAt: string | null,
    messageCode?: Exclude<ApiFortniteMessageCode, null>,
  ): ApiFortniteLiveResponse<T> {
    return {
      status,
      sourceId: SOURCE_ID,
      messageCode:
        messageCode ??
        (status === "NOT_CONFIGURED"
          ? "API_KEY_NOT_CONFIGURED"
          : status === "TIER_LOCKED"
            ? "TIER_LOCKED"
            : status === "UNAVAILABLE"
              ? "UPSTREAM_UNAVAILABLE"
              : null),
      tierLocked: status === "TIER_LOCKED",
      unavailable: status === "UNAVAILABLE",
      cachedAt,
      expiresAt,
      data,
    };
  }

  private optionalValue(value: string | undefined, field: string): string | undefined {
    const normalized = value?.trim();
    if (!normalized) {
      return undefined;
    }
    if (normalized.length > 120) {
      throw new BadRequestException(`${field} must be 120 characters or fewer.`);
    }
    return normalized;
  }

  private requiredValue(value: string, field: string, maxLength: number): string {
    const normalized = value.trim();
    if (normalized.length === 0 || normalized.length > maxLength) {
      throw new BadRequestException(
        `${field} must contain between 1 and ${maxLength} characters.`,
      );
    }
    return normalized;
  }

  private cacheKey(area: string, value: unknown): string {
    const digest = createHash("sha256")
      .update(JSON.stringify(value))
      .digest("hex");
    return `api-fortnite:${area}:${digest}`;
  }

  private async canExposeModelReferences(): Promise<boolean> {
    try {
      const source = await this.sourceRightsService.assertSourceActionAllowed(
        SOURCE_ID,
        "HOST_IMAGES",
      );
      return source.redistributionAllowed;
    } catch (error: unknown) {
      if (error instanceof ForbiddenException) {
        return false;
      }
      throw error;
    }
  }

  private ttlSeconds(environmentKey: string, fallback: number): number {
    const configuredValue = this.configService
      .get<string>(environmentKey)
      ?.trim();
    if (!configuredValue) {
      return fallback;
    }

    const ttlSeconds = Number(configuredValue);
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) {
      throw new Error(`${environmentKey} must be a positive integer in seconds.`);
    }
    return ttlSeconds;
  }

  private async getFallbackMapFromPublicPois(
    mode: string,
  ): Promise<ApiFortniteLiveResponse<ApiFortniteMapData> | null> {
    try {
      await this.sourceRightsService.assertSourceActionAllowed(
        "fortnite_api_com",
        "LIVE_DISPLAY",
      );
    } catch {
      return null;
    }

    let meta = await this.fortniteService.getMeta();
    if (meta.pois.length === 0) {
      try {
        const { snapshot } = await this.fortniteConnector.fetchLiveData();
        let hostImagesAllowed = false;
        try {
          await this.sourceRightsService.assertSourceActionAllowed(
            "fortnite_api_com",
            "HOST_IMAGES",
          );
          hostImagesAllowed = true;
        } catch {
          hostImagesAllowed = false;
        }
        this.fortniteService.publishLiveSnapshot(
          hostImagesAllowed ? snapshot : { ...snapshot, mapImages: null },
          {
            map: this.ttlSeconds("LIVE_CACHE_TTL_MAP_SECONDS", 900),
            news: this.ttlSeconds("LIVE_CACHE_TTL_NEWS_SECONDS", 600),
            default: this.ttlSeconds("LIVE_CACHE_TTL_DEFAULT_SECONDS", 300),
          },
        );
        meta = await this.fortniteService.getMeta();
      } catch {
        return null;
      }
    }

    if (meta.pois.length === 0) {
      return null;
    }

    const pois = meta.pois.map((poi) => ({
      id: poi.id,
      name: poi.name.de || poi.name.en,
      x: poi.location.x,
      y: poi.location.y,
      category: "POI",
    }));

    const xs = pois.map((poi) => poi.x);
    const ys = pois.map((poi) => poi.y);
    const rawMinX = Math.min(...xs);
    const rawMaxX = Math.max(...xs);
    const rawMinY = Math.min(...ys);
    const rawMaxY = Math.max(...ys);
    const padX = Math.max(1000, (rawMaxX - rawMinX) * 0.1);
    const padY = Math.max(1000, (rawMaxY - rawMinY) * 0.1);

    return this.response(
      "LIVE",
      {
        mode,
        worldBounds: {
          minX: rawMinX - padX,
          maxX: rawMaxX + padX,
          minY: rawMinY - padY,
          maxY: rawMaxY + padY,
        },
        // Keep HOST_IMAGES block intact: never expose map image dimensions or URLs from fortnite-api.com.
        imageDimensions: null,
        pois,
      },
      meta.cache.cachedAt,
      meta.cache.expiresAt,
    );
  }
}
