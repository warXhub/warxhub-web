import "server-only";
import { fetchFortniteIslandMap } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:4000/api/v1";

/**
 * Local-only map preview. Enabled exclusively by server-side env:
 * NODE_ENV=development AND FORTNITE_MAP_LOCAL_PREVIEW=true.
 * There is deliberately no client parameter, query flag or cookie that can
 * switch this on, and the flag is a no-op in a production build.
 */
export const LOCAL_MAP_PREVIEW_ENABLED =
  process.env.NODE_ENV === "development" &&
  (process.env.FORTNITE_MAP_LOCAL_PREVIEW ?? "").trim().toLowerCase() === "true";

export interface IslandMapImageVariants {
  de: string | null;
  blank: string | null;
}

export interface IslandMapPoi {
  id: string;
  name: string;
  category: "NAMED_LOCATION" | "LANDMARK" | "LOOT" | "NPC" | "EVENT";
  x: number;
  y: number;
  rawX: number;
  rawY: number;
}

export interface LoadedIslandMap {
  sourceId: string;
  sourceName: string;
  season: string | null;
  attribution: string;
  imageWidth: number | null;
  imageHeight: number | null;
  worldBounds: { minX: number; maxX: number; minY: number; maxY: number } | null;
  pois: IslandMapPoi[];
  images: IslandMapImageVariants;
  localPreview: boolean;
}

interface DevPreviewPayload {
  status?: string;
  sourceId?: string;
  sourceName?: string;
  season?: string | null;
  attribution?: string;
  imageWidth?: number | null;
  imageHeight?: number | null;
  worldBounds?: LoadedIslandMap["worldBounds"];
  variants?: { de?: string | null; blank?: string | null };
  pois?: IslandMapPoi[];
}

function absolute(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
}

async function loadLocalPreview(): Promise<LoadedIslandMap | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/dev/fortnite/island-map`, {
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (!response.ok) return null;
    const raw = (await response.json()) as DevPreviewPayload | { data?: DevPreviewPayload };
    const body = ((raw as { data?: DevPreviewPayload }).data ?? raw) as DevPreviewPayload;
    if (body.status !== "LOCAL_PREVIEW") return null;
    return {
      sourceId: body.sourceId ?? "unknown",
      sourceName: body.sourceName ?? "unknown",
      season: body.season ?? null,
      attribution: body.attribution ?? "",
      imageWidth: body.imageWidth ?? null,
      imageHeight: body.imageHeight ?? null,
      worldBounds: body.worldBounds ?? null,
      pois: body.pois ?? [],
      images: {
        de: absolute(body.variants?.de),
        blank: absolute(body.variants?.blank),
      },
      localPreview: true,
    };
  } catch {
    return null;
  }
}

/**
 * Single entry point for every map surface (map page, intel, home preview).
 * The rights-gated public payload always wins unless the local dev preview is
 * explicitly enabled on this machine.
 */
export async function loadIslandMap(): Promise<LoadedIslandMap | null> {
  if (LOCAL_MAP_PREVIEW_ENABLED) {
    const preview = await loadLocalPreview();
    if (preview && preview.pois.length > 0) return preview;
  }
  try {
    const payload = await fetchFortniteIslandMap();
    if (payload.status !== "LIVE" || !payload.data) return null;
    return {
      sourceId: payload.data.sourceId,
      sourceName: payload.data.sourceName,
      season: payload.data.season,
      attribution: payload.data.attribution,
      imageWidth: payload.data.imageWidth,
      imageHeight: payload.data.imageHeight,
      worldBounds: null,
      pois: payload.data.pois,
      images: {
        de: payload.data.imagePoisUrl,
        blank: payload.data.imageBlankUrl,
      },
      localPreview: false,
    };
  } catch {
    return null;
  }
}