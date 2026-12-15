export interface FortniteLocalMapPreview {
  status: "LOCAL_PREVIEW";
  mode: "LOCAL_DEV_ONLY";
  publicDelivery: false;
  sourceId: string;
  sourceName: string;
  season: string | null;
  attribution: string;
  imageWidth: number | null;
  imageHeight: number | null;
  worldBounds: { minX: number; maxX: number; minY: number; maxY: number } | null;
  variants: { de: string | null; blank: string | null };
  pois: Array<{
    id: string;
    name: string;
    category: string;
    x: number;
    y: number;
    rawX: number;
    rawY: number;
  }>;
}