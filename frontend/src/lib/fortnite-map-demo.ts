export type MapPoiCategory = "poi" | "landmark" | "loot" | "npc" | "event";

export interface MapExplorerPoi {
  id: string;
  name: string;
  category: MapPoiCategory;
  x: number; // normalized 0..1 (west -> east)
  y: number; // normalized 0..1 (north -> south)
  /** Provider-native world coordinates, present only for real map data. */
  rawX?: number;
  rawY?: number;
}

export const MAP_MIN_ZOOM = 1;
export const MAP_MAX_ZOOM = 4;
export const MAP_PAN_LIMIT = 280;

/**
 * DEMO layer: neutral placeholder markers in a normalized 0..1 coordinate
 * space. Deliberately NOT presented as live Fortnite data. A licensed
 * basemap plus approved POI data can replace this array later without
 * changing the explorer component.
 */
export const DEMO_MAP_POIS: readonly MapExplorerPoi[] = [
  { id: "demo-alpha", name: "Demo Alpha", category: "poi", x: 0.28, y: 0.3 },
  { id: "demo-bravo", name: "Demo Bravo", category: "poi", x: 0.62, y: 0.24 },
  { id: "demo-charlie", name: "Demo Charlie", category: "poi", x: 0.74, y: 0.55 },
  { id: "demo-delta", name: "Demo Delta", category: "poi", x: 0.42, y: 0.62 },
  { id: "demo-landmark-1", name: "Demo Landmark 1", category: "landmark", x: 0.18, y: 0.52 },
  { id: "demo-landmark-2", name: "Demo Landmark 2", category: "landmark", x: 0.55, y: 0.78 },
  { id: "demo-loot-1", name: "Demo Loot 1", category: "loot", x: 0.35, y: 0.44 },
  { id: "demo-loot-2", name: "Demo Loot 2", category: "loot", x: 0.68, y: 0.36 },
  { id: "demo-npc-1", name: "Demo NPC 1", category: "npc", x: 0.5, y: 0.18 },
  { id: "demo-event-1", name: "Demo Event 1", category: "event", x: 0.8, y: 0.72 },
];

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return MAP_MIN_ZOOM;
  }
  return Math.min(MAP_MAX_ZOOM, Math.max(MAP_MIN_ZOOM, zoom));
}

export function clampPan(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(MAP_PAN_LIMIT, Math.max(-MAP_PAN_LIMIT, value));
}

/** Converts a normalized 0..1 coordinate into a CSS percentage (0..100 %). */
export function toPercent(value: number): string {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return `${(clamped * 100).toFixed(3)}%`;
}

export function filterMapPois(
  pois: readonly MapExplorerPoi[],
  query: string,
  category: "all" | MapPoiCategory,
): MapExplorerPoi[] {
  const needle = query.trim().toLocaleLowerCase("en-US");
  return pois.filter((poi) => {
    const matchesCategory = category === "all" || poi.category === category;
    const matchesQuery =
      needle.length === 0 || poi.name.toLocaleLowerCase("en-US").includes(needle);
    return matchesCategory && matchesQuery;
  });
}
