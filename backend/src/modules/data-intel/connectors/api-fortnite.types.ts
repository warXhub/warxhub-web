export type ApiFortniteLiveStatus =
  | "LIVE"
  | "NOT_CONFIGURED"
  | "TIER_LOCKED"
  | "UNAVAILABLE";

export type ApiFortniteMessageCode =
  | "API_KEY_NOT_CONFIGURED"
  | "TIER_LOCKED"
  | "UPSTREAM_UNAVAILABLE"
  | "RIGHTS_NOT_CLEARED"
  | null;

export interface ApiFortniteLiveResponse<T> {
  status: ApiFortniteLiveStatus;
  sourceId: "api_fortnite_com";
  messageCode: ApiFortniteMessageCode;
  tierLocked: boolean;
  unavailable: boolean;
  cachedAt: string | null;
  expiresAt: string | null;
  data: T;
}

export interface ApiFortniteWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface ApiFortnitePoi {
  id: string;
  name: string;
  x: number;
  y: number;
  category: string | null;
}

export interface ApiFortniteMapData {
  mode: string | null;
  worldBounds: ApiFortniteWorldBounds | null;
  imageDimensions: { width: number | null; height: number | null } | null;
  pois: ApiFortnitePoi[];
}

export interface ApiFortniteWeapon {
  id: string;
  name: string;
  category: string | null;
  weaponClass: string | null;
  rarity: string | null;
  damage: number | null;
  fireRate: number | null;
  magazineSize: number | null;
  reloadTime: number | null;
}

export interface ApiFortniteShopOffer {
  id: string;
  name: string;
  itemType: string | null;
  category: string | null;
  rarity: string | null;
  section: string | null;
  price: number | null;
  currency: string | null;
  setName: string | null;
  releaseDate: string | null;
}

export interface ApiFortniteBattlePass {
  season: string | null;
  title: string | null;
  items: ApiFortniteCosmetic[];
}

export interface ApiFortniteCosmetic {
  id: string;
  name: string;
  type: string | null;
  rarity: string | null;
  setName: string | null;
  releaseDate: string | null;
}

export interface ApiFortnitePlayerStats {
  accountId: string | null;
  displayName: string | null;
  wins: number | null;
  kills: number | null;
  matches: number | null;
  kd: number | null;
  winRate: number | null;
  rankedRank: string | null;
  rankedDivision: string | null;
  level: number | null;
}

export interface ApiFortniteReplay {
  matchId: string;
  mode: string | null;
  map: string | null;
  startedAt: string | null;
  durationSeconds: number | null;
  playerCount: number | null;
  eliminations: number | null;
  placement: number | null;
}

export interface ApiFortniteEvent {
  id: string;
  name: string;
  status: string | null;
  mode: string | null;
  startsAt: string | null;
  endsAt: string | null;
  playerCount: number | null;
}

export interface ApiFortniteLeaderboardEntry {
  rank: number | null;
  displayName: string | null;
  points: number | null;
  wins: number | null;
}

export interface ApiFortniteEventsData {
  events: ApiFortniteEvent[];
  selectedEventId: string | null;
  leaderboardStatus: "NOT_REQUESTED" | "LIVE" | "TIER_LOCKED" | "UNAVAILABLE";
  leaderboard: ApiFortniteLeaderboardEntry[];
}

export type ApiFortniteAssetUrlStatus =
  | "AVAILABLE"
  | "NO_MODEL"
  | "INVALID_URL"
  | "RIGHTS_RESTRICTED";

export interface ApiFortniteShopModel {
  id: string;
  name: string;
  itemType: string | null;
  rarity: string | null;
  setName: string | null;
  format: "GLTF" | "GLB" | "UNKNOWN";
  assetUrl: string | null;
  assetUrlStatus: ApiFortniteAssetUrlStatus;
  contentType: string | null;
  fileSizeBytes: number | null;
  version: string | null;
}

export interface ApiFortniteShop3dData {
  models: ApiFortniteShopModel[];
  assetRightsStatus: "CLEARED" | "RESTRICTED";
}

export interface ApiFortniteReplayWaypoint {
  x: number;
  y: number;
  z: number | null;
  at: string | null;
  eventType: string | null;
}

export interface ApiFortniteReplayTrack {
  playerId: string | null;
  displayName: string | null;
  waypoints: ApiFortniteReplayWaypoint[];
}

export interface ApiFortniteReplayEvent {
  eventType: string;
  at: string | null;
  x: number | null;
  y: number | null;
  actor: string | null;
  target: string | null;
  item: string | null;
}

export interface ApiFortniteStormZone {
  phase: number | null;
  at: string | null;
  centerX: number | null;
  centerY: number | null;
  radius: number | null;
}

export interface ApiFortniteReplayTracksData {
  matchId: string;
  tracks: ApiFortniteReplayTrack[];
  stormZones: ApiFortniteStormZone[];
  eliminations: ApiFortniteReplayEvent[];
  lootEvents: ApiFortniteReplayEvent[];
}

export interface ApiFortniteStudioEntry {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  status: string | null;
  version: string | null;
  updatedAt: string | null;
}

export interface ApiFortniteStudioToolsData {
  marshal: ApiFortniteLiveResponse<ApiFortniteStudioEntry[]>;
  uefn: ApiFortniteLiveResponse<ApiFortniteStudioEntry[]>;
  uiPackages: ApiFortniteLiveResponse<ApiFortniteStudioEntry[]>;
}

export interface ApiFortniteShopFilters {
  type?: string;
  rarity?: string;
  section?: string;
  search?: string;
  lang?: string;
}

export interface ApiFortniteWeaponFilters {
  type?: string;
  rarity?: string;
  search?: string;
}

export interface ApiFortnitePlayerLookup {
  displayName?: string;
  accountId?: string;
}
