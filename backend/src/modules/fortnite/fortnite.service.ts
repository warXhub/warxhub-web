import { Injectable } from "@nestjs/common";
import {
  FORTNITE_SOURCE_METADATA,
  type FortniteBrNews,
  type FortniteLiveSnapshot,
  type FortniteMapImages,
  type FortniteMetaResponse,
  type FortnitePoi,
  type FortnitePlaylist,
} from "./fortnite.types";
import { LiveCacheService } from "../data-intel/cache/live-cache.service";
import { SourceRightsService } from "../data-intel/source-rights.service";

const FORTNITE_RIGHTS_SOURCE_ID = "fortnite_api_com";

interface CachedLiveValue<T> {
  data: T;
  lastSyncedAt: string;
}

const LIVE_CACHE_KEYS = {
  map: "fortnite:live:map",
  mapImages: "fortnite:live:map-images",
  news: "fortnite:live:news",
  playlists: "fortnite:live:playlists",
} as const;

@Injectable()
export class FortniteService {
  private liveSnapshot: FortniteMetaResponse | null = null;

  constructor(
    private readonly liveCacheService: LiveCacheService,
    private readonly sourceRightsService: SourceRightsService,
  ) {}

  private async hasApprovedRights(): Promise<boolean> {
    try {
      const source = await this.sourceRightsService.getSourceById(
        FORTNITE_RIGHTS_SOURCE_ID,
      );
      return (
        source?.approvalStatus === "APPROVED" &&
        source.commercialAllowed === true
      );
    } catch {
      return false;
    }
  }

  async getMeta(): Promise<FortniteMetaResponse> {
    const rightsApproved = await this.hasApprovedRights();
    if (!rightsApproved) {
      // Fail closed: never serve stale snapshots or cached live data while the
      // source is not confirmed by the rights registry.
      this.clearSnapshot();
      return this.lockedResponse();
    }

    if (this.liveSnapshot !== null) {
      return this.liveSnapshot;
    }

    const map = this.liveCacheService.get<
      CachedLiveValue<readonly FortnitePoi[]>
    >(LIVE_CACHE_KEYS.map);
    const mapImages = this.liveCacheService.get<
      CachedLiveValue<FortniteMapImages | null>
    >(LIVE_CACHE_KEYS.mapImages);
    const news = this.liveCacheService.get<
      CachedLiveValue<readonly FortniteBrNews[]>
    >(LIVE_CACHE_KEYS.news);
    const playlists = this.liveCacheService.get<
      CachedLiveValue<readonly FortnitePlaylist[]>
    >(LIVE_CACHE_KEYS.playlists);
    const activeCacheEntries = [map, mapImages, news, playlists].filter(
      (entry): entry is NonNullable<typeof entry> => entry !== null,
    );

    if (activeCacheEntries.length === 0) {
      return {
        gameSlug: "fortnite",
        status: "IN_DEVELOPMENT",
        lastSyncedAt: null,
        source: FORTNITE_SOURCE_METADATA,
        mapImages: null,
        pois: [],
        news: [],
        playlists: [],
        cache: {
          mode: "LIVE_TTL",
          cachedAt: null,
          expiresAt: null,
        },
      };
    }

    const cachedAt = activeCacheEntries.reduce<string | null>(
      (earliest, entry) =>
        earliest === null || entry.cachedAt < earliest
          ? entry.cachedAt
          : earliest,
      null,
    );
    const expiresAt = activeCacheEntries.reduce<string | null>(
      (earliest, entry) =>
        earliest === null || entry.expiresAt < earliest
          ? entry.expiresAt
          : earliest,
      null,
    );
    const lastSyncedAt = activeCacheEntries.reduce<string | null>(
      (latest, entry) =>
        latest === null || entry.value.lastSyncedAt > latest
          ? entry.value.lastSyncedAt
          : latest,
      null,
    );

    return {
      gameSlug: "fortnite",
      status: "LIVE",
      lastSyncedAt,
      source: FORTNITE_SOURCE_METADATA,
      mapImages: mapImages?.value.data ?? null,
      pois: map?.value.data ?? [],
      news: news?.value.data ?? [],
      playlists: playlists?.value.data ?? [],
      cache: {
        mode: "LIVE_TTL",
        cachedAt,
        expiresAt,
      },
    };
  }

  private lockedResponse(): FortniteMetaResponse {
    return {
      gameSlug: "fortnite",
      status: "IN_DEVELOPMENT",
      lastSyncedAt: null,
      source: {
        sourceName: FORTNITE_SOURCE_METADATA.sourceName,
        licenseType: FORTNITE_SOURCE_METADATA.licenseType,
        commercialUseAllowed: false,
        licenseReviewed: false,
      },
      mapImages: null,
      pois: [],
      news: [],
      playlists: [],
      cache: {
        mode: "LIVE_TTL",
        cachedAt: null,
        expiresAt: null,
      },
    };
  }

  publishSnapshot(snapshot: FortniteLiveSnapshot): void {
    this.clearCacheEntries();
    this.liveSnapshot = {
      gameSlug: "fortnite",
      status: "LIVE",
      lastSyncedAt: new Date().toISOString(),
      source: FORTNITE_SOURCE_METADATA,
      mapImages: snapshot.mapImages,
      pois: snapshot.pois,
      news: snapshot.news,
      playlists: snapshot.playlists,
      cache: {
        mode: "PERSISTED",
        cachedAt: null,
        expiresAt: null,
      },
    };
  }

  publishLiveSnapshot(
    snapshot: FortniteLiveSnapshot,
    ttlSeconds: {
      map: number;
      news: number;
      default: number;
    },
  ): void {
    this.liveSnapshot = null;
    this.clearCacheEntries();
    const lastSyncedAt = new Date().toISOString();
    this.liveCacheService.set(
      LIVE_CACHE_KEYS.map,
      { data: snapshot.pois, lastSyncedAt },
      ttlSeconds.map,
    );
    this.liveCacheService.set(
      LIVE_CACHE_KEYS.mapImages,
      { data: snapshot.mapImages, lastSyncedAt },
      ttlSeconds.map,
    );
    this.liveCacheService.set(
      LIVE_CACHE_KEYS.news,
      { data: snapshot.news, lastSyncedAt },
      ttlSeconds.news,
    );
    this.liveCacheService.set(
      LIVE_CACHE_KEYS.playlists,
      { data: snapshot.playlists, lastSyncedAt },
      ttlSeconds.default,
    );
  }

  clearSnapshot(): void {
    this.liveSnapshot = null;
    this.clearCacheEntries();
  }

  clearMapImages(): void {
    if (this.liveSnapshot !== null) {
      this.liveSnapshot = { ...this.liveSnapshot, mapImages: null };
    }
    this.liveCacheService.delete(LIVE_CACHE_KEYS.mapImages);
  }

  private clearCacheEntries(): void {
    for (const key of Object.values(LIVE_CACHE_KEYS)) {
      this.liveCacheService.delete(key);
    }
  }
}
