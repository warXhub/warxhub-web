import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { FortniteLocalMapPreview } from "./fortnite-map-local.types";

export type { FortniteLocalMapPreview };
import { ConfigService } from "@nestjs/config";
import { SourceRightsService } from "../data-intel/source-rights.service";
import type { SourceRightsRecord } from "../data-intel/source-rights.service";
import {
  FORTNITE_MAP_PROVIDER,
  normalizePois,
  type FortniteMapProvider,
  type FortniteMapProviderSnapshot,
} from "./fortnite-map.provider";
import type {
  FortniteIslandMapData,
  FortniteIslandMapResponse,
  FortniteIslandMapRights,
  FortniteIslandMapStatus,
} from "./fortnite-map.types";

const DEFAULT_CACHE_TTL_SECONDS = 900;

interface CacheEntry {
  data: FortniteIslandMapData;
  cachedAt: number;
  expiresAt: number;
}

/**
 * Single gate for the real Fortnite island map.
 *
 * A real map is only delivered when ALL of the following hold:
 *  1. the rights registry allows LIVE_DISPLAY for the configured source,
 *  2. the central release switch FORTNITE_MAP_PUBLIC_ENABLED is "true",
 *  3. image URLs are only attached when HOST_IMAGES is additionally cleared.
 *
 * Everything else returns a controlled, data-free payload. The cache is only
 * written for cleared data, so a blocked request never leaks through it.
 */
@Injectable()
export class FortniteIslandMapService {
  private cache: CacheEntry | null = null;

  constructor(
    @Inject(FORTNITE_MAP_PROVIDER)
    private readonly provider: FortniteMapProvider,
    private readonly configService: ConfigService,
    private readonly sourceRightsService: SourceRightsService,
  ) {}

  async getIslandMap(): Promise<FortniteIslandMapResponse> {
    const sourceId =
      this.configService.get<string>("FORTNITE_MAP_SOURCE_ID")?.trim() ||
      this.provider.sourceId;
    const publicEnabled =
      this.configService
        .get<string>("FORTNITE_MAP_PUBLIC_ENABLED")
        ?.trim()
        .toLowerCase() === "true";

    const rights: FortniteIslandMapRights = {
      approvalStatus: "UNVERIFIED",
      commercialAllowed: false,
      liveDisplayAllowed: false,
      imageHostingAllowed: false,
      publicEnabled,
    };

    let record: SourceRightsRecord;
    try {
      record = await this.sourceRightsService.assertSourceActionAllowed(
        sourceId,
        "LIVE_DISPLAY",
      );
    } catch (error: unknown) {
      if (error instanceof ForbiddenException) {
        return this.blocked("RIGHTS_NOT_CLEARED", rights);
      }
      throw error;
    }

    rights.approvalStatus = record.approvalStatus;
    rights.commercialAllowed = record.commercialAllowed;
    rights.liveDisplayAllowed = true;

    try {
      await this.sourceRightsService.assertSourceActionAllowed(
        sourceId,
        "HOST_IMAGES",
      );
      rights.imageHostingAllowed = true;
    } catch {
      rights.imageHostingAllowed = false;
    }

    if (!publicEnabled) {
      return this.blocked("PUBLIC_DISABLED", rights);
    }

    const cached = this.readCache();
    if (cached) {
      return this.live(cached.data, cached.cachedAt, cached.expiresAt, rights);
    }

    let snapshot: FortniteMapProviderSnapshot;
    try {
      snapshot = await this.provider.fetchIslandMap();
    } catch {
      return this.blocked("UPSTREAM_UNAVAILABLE", rights);
    }

    const versionOverride =
      this.configService.get<string>("FORTNITE_MAP_VERSION")?.trim() || null;
    const data: FortniteIslandMapData = {
      sourceId: snapshot.sourceId,
      sourceName: snapshot.sourceName,
      season: snapshot.season ?? versionOverride,
      // Never expose provider image URLs unless image hosting is cleared.
      imageBlankUrl: rights.imageHostingAllowed
        ? snapshot.imageBlankUrl
        : null,
      imagePoisUrl: rights.imageHostingAllowed ? snapshot.imagePoisUrl : null,
      imageWidth: rights.imageHostingAllowed ? snapshot.imageWidth : null,
      imageHeight: rights.imageHostingAllowed ? snapshot.imageHeight : null,
      worldBounds: snapshot.worldBounds,
      pois: normalizePois(snapshot),
      attribution: snapshot.attribution,
    };

    const ttlSeconds = this.ttlSeconds();
    const now = Date.now();
    this.cache =
      ttlSeconds > 0
        ? { data, cachedAt: now, expiresAt: now + ttlSeconds * 1000 }
        : null;

    return this.live(data, now, this.cache?.expiresAt ?? null, rights);
  }

  /**
   * LOCAL DEVELOPMENT PREVIEW ONLY.
   * Never used by the public endpoint; returns provider data without caching,
   * with image URLs replaced by the loopback-only image proxy.
   */
  async getLocalPreview(): Promise<FortniteLocalMapPreview> {
    const snapshot = await this.provider.fetchIslandMap();
    const proxy = (variant: "de" | "blank", url: string | null): string | null =>
      url ? `/dev/fortnite/island-map/image?variant=${variant}` : null;
    return {
      status: "LOCAL_PREVIEW",
      mode: "LOCAL_DEV_ONLY",
      publicDelivery: false,
      sourceId: snapshot.sourceId,
      sourceName: snapshot.sourceName,
      season:
        snapshot.season ??
        (this.configService.get<string>("FORTNITE_MAP_VERSION")?.trim() || null),
      attribution: snapshot.attribution,
      imageWidth: snapshot.imageWidth,
      imageHeight: snapshot.imageHeight,
      worldBounds: snapshot.worldBounds,
      variants: {
        de: proxy("de", snapshot.imagePoisUrl),
        blank: proxy("blank", snapshot.imageBlankUrl),
      },
      pois: normalizePois(snapshot),
    };
  }

  /** Resolves and validates the provider image URL for the preview proxy. */
  async getLocalPreviewImageUrl(
    variant: "de" | "blank",
  ): Promise<{ url: string; suggestedName: string }> {
    const snapshot = await this.provider.fetchIslandMap();
    const url = variant === "de" ? snapshot.imagePoisUrl : snapshot.imageBlankUrl;
    if (!url) {
      throw new NotFoundException("Map variant unavailable.");
    }
    return {
      url,
      suggestedName: variant === "de" ? "map_de.png" : "map_blank.png",
    };
  }

  /** LOCAL DEVELOPMENT ONLY: streams a validated provider image (no storage). */
  async fetchProviderImage(url: string): Promise<{ contentType: string; bytes: Buffer }> {
    return this.provider.fetchMapImage(url);
  }

  private readCache(): CacheEntry | null {
    if (!this.cache) {
      return null;
    }
    if (this.cache.expiresAt <= Date.now()) {
      this.cache = null;
      return null;
    }
    return this.cache;
  }

  private ttlSeconds(): number {
    const configured = this.configService
      .get<string>("FORTNITE_MAP_CACHE_TTL_SECONDS")
      ?.trim();
    if (!configured) {
      return DEFAULT_CACHE_TTL_SECONDS;
    }
    const parsed = Number(configured);
    return Number.isSafeInteger(parsed) && parsed >= 0
      ? parsed
      : DEFAULT_CACHE_TTL_SECONDS;
  }

  private live(
    data: FortniteIslandMapData,
    cachedAt: number,
    expiresAt: number | null,
    rights: FortniteIslandMapRights,
  ): FortniteIslandMapResponse {
    return {
      status: "LIVE",
      messageCode: null,
      rights,
      data,
      cache: {
        cachedAt: new Date(cachedAt).toISOString(),
        expiresAt: expiresAt === null ? null : new Date(expiresAt).toISOString(),
      },
    };
  }

  private blocked(
    status: FortniteIslandMapStatus,
    rights: FortniteIslandMapRights,
  ): FortniteIslandMapResponse {
    return {
      status,
      messageCode:
        {
          RIGHTS_NOT_CLEARED: "RIGHTS_NOT_CLEARED",
          PUBLIC_DISABLED: "PUBLIC_RELEASE_DISABLED",
          UPSTREAM_UNAVAILABLE: "MAP_PROVIDER_UNAVAILABLE",
          NOT_CONFIGURED: "MAP_PROVIDER_NOT_CONFIGURED",
          LIVE: null,
        }[status] ?? null,
      rights,
      data: null,
      cache: { cachedAt: null, expiresAt: null },
    };
  }
}
