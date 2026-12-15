export type FortniteIslandMapStatus =
  | "LIVE"
  | "RIGHTS_NOT_CLEARED"
  | "PUBLIC_DISABLED"
  | "UPSTREAM_UNAVAILABLE"
  | "NOT_CONFIGURED";

export type FortniteMapPoiCategory =
  | "NAMED_LOCATION"
  | "LANDMARK"
  | "LOOT"
  | "NPC"
  | "EVENT";

export interface FortniteMapPoi {
  id: string;
  name: string;
  category: FortniteMapPoiCategory;
  /** Normalized 0..1, origin top-left (NW), x = east, y = south. */
  x: number;
  y: number;
  /** Raw provider coordinates when the source supports them. */
  rawX: number;
  rawY: number;
}

export interface FortniteWorldBoundsData {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface FortniteIslandMapData {
  sourceId: string;
  sourceName: string;
  /** Provider season/map version label, null when the source omits it. */
  season: string | null;
  /** Only populated when HOST_IMAGES rights are cleared. */
  imageBlankUrl: string | null;
  imagePoisUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  worldBounds: FortniteWorldBoundsData | null;
  pois: FortniteMapPoi[];
  /** Attribution shown in the UI, always present. */
  attribution: string;
}

export interface FortniteIslandMapRights {
  approvalStatus: string;
  commercialAllowed: boolean;
  liveDisplayAllowed: boolean;
  imageHostingAllowed: boolean;
  /** Central release switch (FORTNITE_MAP_PUBLIC_ENABLED). */
  publicEnabled: boolean;
}

export interface FortniteIslandMapResponse {
  status: FortniteIslandMapStatus;
  messageCode: string | null;
  rights: FortniteIslandMapRights;
  data: FortniteIslandMapData | null;
  cache: {
    cachedAt: string | null;
    expiresAt: string | null;
  };
}
