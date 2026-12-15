import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { FortniteMapPoi, FortniteMapPoiCategory } from "./fortnite-map.types";

/**
 * Raw island map snapshot as delivered by a provider implementation.
 * Coordinates are provider-native world units.
 */
export interface FortniteWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface FortniteMapProviderSnapshot {
  sourceId: string;
  sourceName: string;
  season: string | null;
  attribution: string;
  imageBlankUrl: string | null;
  imagePoisUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  worldBounds: FortniteWorldBounds | null;
  pois: Array<{
    id: string;
    name: string;
    category: FortniteMapPoiCategory;
    x: number;
    y: number;
  }>;
}

/**
 * Swap point for the real Fortnite island map. Implementations must never
 * invent POIs or map data: anything they do not receive is returned as null.
 */
export interface FortniteMapProvider {
  readonly sourceId: string;
  fetchIslandMap(): Promise<FortniteMapProviderSnapshot>;
  /** Streams a provider image for the local-only preview proxy (no storage). */
  fetchMapImage(url: string): Promise<{ contentType: string; bytes: Buffer }>;
}

export const FORTNITE_MAP_PROVIDER = Symbol("FORTNITE_MAP_PROVIDER");

interface FortniteApiMapResponse {
  data?: {
    images?: {
      blank?: string;
      pois?: string;
    };
    pois?: Array<{
      id?: string;
      name?: string;
      location?: { x?: number; y?: number };
    }>;
    season?: string | number;
    lastModified?: string;
  };
}

const DEFAULT_MAP_URL = "https://fortnite-api.com/v1/map";
const DEFAULT_TIMEOUT_MS = 8000;

function toNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

/**
 * Reads width/height from a PNG header. The map provider only serves PNGs
 * (verified: 2048x2048, 1:1), so a 33-byte ranged request is enough to record
 * the real resolution instead of inventing dimensions.
 */
export function parsePngSize(buffer: Uint8Array): { width: number; height: number } | null {
  if (buffer.length < 24) {
    return null;
  }
  const signature = Buffer.from(buffer.subarray(0, 8)).toString("hex");
  if (signature !== "89504e470d0a1a0a") {
    return null;
  }
  const view = Buffer.from(buffer);
  return { width: view.readUInt32BE(16), height: view.readUInt32BE(20) };
}

async function readRemotePngSize(
  url: string,
): Promise<{ width: number; height: number } | null> {
  try {
    const response = await fetch(url, {
      headers: { range: "bytes=0-32", accept: "image/png" },
    });
    if (!response.ok) {
      return null;
    }
    return parsePngSize(new Uint8Array(await response.arrayBuffer()));
  } catch {
    return null;
  }
}

function boundsFromPois(
  pois: FortniteMapProviderSnapshot["pois"],
): FortniteWorldBounds | null {
  if (pois.length === 0) {
    return null;
  }
  const xs = pois.map((poi) => poi.x);
  const ys = pois.map((poi) => poi.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

/**
 * Real provider: fortnite-api.com map endpoint. The connector already knows
 * the endpoint; it is re-read here so map image URLs stay available while the
 * rights gate decides whether they may be exposed.
 */
@Injectable()
export class FortniteApiComMapProvider implements FortniteMapProvider {
  readonly sourceId = "fortnite_api_com";
  private readonly logger = new Logger(FortniteApiComMapProvider.name);

  constructor(private readonly configService: ConfigService) {}

  async fetchMapImage(url: string): Promise<{ contentType: string; bytes: Buffer }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { accept: "image/png" },
      });
      if (!response.ok) {
        throw new Error(`Map image responded with ${response.status}`);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 8 * 1024 * 1024) {
        throw new Error("Map image exceeds the local preview size limit.");
      }
      return {
        contentType: response.headers.get("content-type") ?? "image/png",
        bytes,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async fetchIslandMap(): Promise<FortniteMapProviderSnapshot> {
    const baseUrl =
      this.configService.get<string>("FORTNITE_MAP_PROVIDER_URL")?.trim() ||
      DEFAULT_MAP_URL;
    const language =
      this.configService.get<string>("FORTNITE_MAP_LANGUAGE")?.trim() || "de";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    let payload: FortniteApiMapResponse;
    try {
      const response = await fetch(
        `${baseUrl}?language=${encodeURIComponent(language)}`,
        {
          signal: controller.signal,
          headers: { accept: "application/json" },
        },
      );
      if (!response.ok) {
        throw new Error(`Map provider responded with ${response.status}`);
      }
      payload = (await response.json()) as FortniteApiMapResponse;
    } finally {
      clearTimeout(timeout);
    }

    const data = payload.data;
    const rawPois = Array.isArray(data?.pois) ? data.pois : [];
    const pois = rawPois.flatMap((poi) => {
      const name = toOptionalString(poi?.name);
      const x = toNumber(poi?.location?.x);
      const y = toNumber(poi?.location?.y);
      if (!name || x === null || y === null) {
        return [];
      }
      return [
        {
          id: toOptionalString(poi?.id) ?? name,
          name,
          category: categoryFromProviderId(toOptionalString(poi?.id)),
          x,
          y,
        },
      ];
    });

    if (pois.length === 0) {
      this.logger.warn(
        `Map provider returned no usable POIs (season=${String(data?.season ?? "unknown")}).`,
      );
    }

    const imageBlankUrl = toOptionalString(data?.images?.blank);
    const imagePoisUrl = toOptionalString(data?.images?.pois);
    const measured =
      (imageBlankUrl ? await readRemotePngSize(imageBlankUrl) : null) ??
      (imagePoisUrl ? await readRemotePngSize(imagePoisUrl) : null);

    return {
      sourceId: this.sourceId,
      sourceName: "fortnite-api.com",
      // This endpoint exposes only { images, pois }; season is not provided.
      season: toOptionalString(data?.season),
      attribution: "Kartendaten: fortnite-api.com",
      imageBlankUrl,
      imagePoisUrl,
      imageWidth: measured?.width ?? null,
      imageHeight: measured?.height ?? null,
      worldBounds: boundsFromPois(pois),
      pois,
    };
  }
}

/**
 * The provider exposes no explicit POI category field. The only structural
 * signal in the payload is the id token (e.g. `Athena.Location.POI.Generic.01`
 * vs `Athena.Location.UnNamedPOI.Landmark.09`). Categories are therefore
 * derived from that id token only — never from the localized name — and no
 * category is invented for tokens the provider does not send.
 */
export function categoryFromProviderId(id: string | null): FortniteMapPoiCategory {
  const token = (id ?? "").toLowerCase();
  if (/(^|\.)landmark(\.|$)/.test(token)) {
    return "LANDMARK";
  }
  return "NAMED_LOCATION";
}

export function normalizePois(
  snapshot: FortniteMapProviderSnapshot,
): FortniteMapPoi[] {
  if (snapshot.pois.length === 0) {
    return [];
  }
  const xs = snapshot.pois.map((poi) => poi.x);
  const ys = snapshot.pois.map((poi) => poi.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  return snapshot.pois.map((poi) => ({
    id: poi.id,
    name: poi.name,
    category: poi.category,
    x: Number(((poi.x - minX) / spanX).toFixed(6)),
    y: Number(((poi.y - minY) / spanY).toFixed(6)),
    rawX: poi.x,
    rawY: poi.y,
  }));
}
