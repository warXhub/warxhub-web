export type WeaponClass = "AR" | "SMG" | "SNIPER";
export type MetaTier = "TOP_META" | "META" | "CONTENDER";
export type ImpactType = "BUFF" | "NERF" | "ADJUSTED";
export type BuildMode = "CASUAL" | "COMPETITIVE";
export type AttachmentSlot =
  | "MUZZLE"
  | "BARREL"
  | "UNDERBARREL"
  | "MAGAZINE"
  | "GRIP_OR_OPTIC";

export interface LocalizedText {
  de: string;
  en: string;
}

export interface MetaAttachment {
  slot: AttachmentSlot;
  name: LocalizedText;
  attachmentCategory?: AttachmentCategory;
}

export type AttachmentCategory =
  | "STANDARD"
  | "APEX"
  | "CONVERSION_KIT"
  | "AFTERMARKET";
export interface EditorialBuild {
  mode: BuildMode;
  title: LocalizedText;
  buildType: "EDITORIAL";
  attachments: MetaAttachment[];
  shareCode: string;
  stats: BuildStats;
}

export interface BuildStats {
  ttkMs: number;
  adsMs: number;
  effectiveRangeM: number;
  recoilRating: number;
}

export interface LatestImpact {
  impactType: ImpactType;
  patchId: string;
  versionLabel: string;
  sequenceNumber: number;
  summary: LocalizedText;
}

export interface MetaWeapon {
  id: string;
  slug: string;
  name: string;
  weaponClass: WeaponClass;
  tier: MetaTier;
  latestImpact: LatestImpact | null;
  editorialBuilds: Record<BuildMode, EditorialBuild>;
}

export interface WarzoneMetaCatalog {
  source: "CURATED_SEED";
  weapons: MetaWeapon[];
}

export interface ShareBuildPayload {
  weaponSlug: string;
  mode: BuildMode;
  title: string;
  attachments: MetaAttachment[];
}

export interface ValidatedWarzoneShare {
  weapon: MetaWeapon;
  build: {
    mode: BuildMode;
    title: string;
    shareCode: string;
    attachments: MetaAttachment[];
    stats: BuildStats;
  };
}

export type DataIntelGameSlug = "warzone" | "bf6" | "apex" | "fortnite";
export type DataIntelEntityType = "WEAPON" | "ATTACHMENT" | "PATCH_NOTE";
export type DataIntelChangeType = "BUFF" | "NERF" | "ADJUSTED" | "NEW";
export type DataIntelQualityStatus =
  | "SOURCE_CONFIRMED"
  | "MULTI_SOURCE_CONFIRMED"
  | "AI_ESTIMATE"
  | "EDITORIAL_APPROVED";
export type DataIntelReviewStatus = "PENDING" | "APPROVED" | "REJECTED";
export type DataIntelDecision = "APPROVED" | "REJECTED";

export interface DataIntelProposal {
  id: string;
  gameSlug: DataIntelGameSlug;
  entityType: DataIntelEntityType;
  entityName: string;
  changeType: DataIntelChangeType;
  previousValue: string;
  proposedValue: string;
  sourceName: string | null;
  licenseType: string | null;
  qualityStatus: DataIntelQualityStatus;
  aiSummary: LocalizedText;
  aiConfidence: number;
  reviewStatus: DataIntelReviewStatus;
  createdAt: string;
  isExample: boolean;
  reviewedAt: string | null;
  reviewerNote: string | null;
}

export interface DataIntelDecisionResult {
  proposal: DataIntelProposal;
  actorType: "EDITORIAL_HUMAN";
  reviewedAt: string;
  reviewerNote: string | null;
  publicationLogId: string | null;
}

export type ConnectorSyncStatus =
  | "NOT_CONFIGURED"
  | "NEVER_SYNCED"
  | "RUNNING"
  | "SUCCEEDED"
  | "PARTIAL"
  | "FAILED";

export interface ConnectorSyncSummary {
  gameSlug: DataIntelGameSlug;
  sourceName: string;
  licenseType: string;
  commercialUseAllowed: boolean;
  licenseReviewed: boolean;
  configured: boolean;
  status: ConnectorSyncStatus;
  lastSyncAt: string | null;
  recordsSeen: number;
  autoPublishedCount: number;
  quarantinedCount: number;
  error: string | null;
}

export interface DataIntelPipelineEntry {
  id: string;
  gameSlug: DataIntelGameSlug;
  sourceName: string;
  licenseType: string;
  externalId: string;
  entityType: "WEAPON" | "ATTACHMENT" | "PATCH_NOTE" | "INVALID";
  entityName: string;
  outcome: "AUTO_PUBLISHED" | "QUARANTINE";
  quarantineReason: string | null;
  changeType: string | null;
  previousValue: string | null;
  proposedValue: string | null;
  createdAt: string;
}

export interface DataIntelStatus {
  operatingMode: "automatic";
  publicationRule: "auto_with_guardrails";
  aiCanPublish: false;
  executionStatus: "IDLE" | "RUNNING";
  liveIngestionEnabled: boolean;
  autoPublishedCount: number;
  quarantinedCount: number;
  connectors: ConnectorSyncSummary[];
  recentEntries: DataIntelPipelineEntry[];
}

export interface AutoSyncResult {
  startedAt: string;
  completedAt: string;
  autoPublishedCount: number;
  quarantinedCount: number;
  connectors: ConnectorSyncSummary[];
}

export interface FortniteMapPoi {
  id: string;
  name: LocalizedText;
  location: {
    x: number;
    y: number;
  };
}

export interface FortniteBrNews {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  date: string;
}

export type FortnitePlaylistMode =
  | "BATTLE_ROYALE"
  | "ZERO_BUILD"
  | "RANKED";

export interface FortnitePlaylist {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  maxPlayers: number;
  modes: FortnitePlaylistMode[];
}

export interface FortniteMapImages {
  blank: string | null;
  pois: string | null;
}

export interface FortniteMeta {
  gameSlug: "fortnite";
  status: "LIVE" | "IN_DEVELOPMENT";
  lastSyncedAt: string | null;
  cache: {
    mode: "LIVE_TTL" | "PERSISTED";
    cachedAt: string | null;
    expiresAt: string | null;
  };
  mapImages?: FortniteMapImages | null;
  source: {
    sourceName: "Fortnite-API (Public JSON)";
    licenseType: "Public API Metadata";
    commercialUseAllowed: true;
    licenseReviewed: true;
  };
  pois: FortniteMapPoi[];
  news: FortniteBrNews[];
  playlists: FortnitePlaylist[];
}

export const EMPTY_FORTNITE_META: FortniteMeta = {
  gameSlug: "fortnite",
  status: "IN_DEVELOPMENT",
  lastSyncedAt: null,
  cache: {
    mode: "LIVE_TTL",
    cachedAt: null,
    expiresAt: null,
  },
  source: {
    sourceName: "Fortnite-API (Public JSON)",
    licenseType: "Public API Metadata",
    commercialUseAllowed: true,
    licenseReviewed: true,
  },
  pois: [],
  news: [],
  playlists: [],
};

export interface FortniteWorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface FortniteApiMapPoi {
  id: string;
  name: string;
  x: number;
  y: number;
  category: string | null;
}

export interface FortniteApiMap {
  mode: string | null;
  worldBounds: FortniteWorldBounds | null;
  imageDimensions: { width: number | null; height: number | null } | null;
  pois: FortniteApiMapPoi[];
}

export interface FortniteApiWeapon {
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

export interface FortniteApiShopOffer {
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

export interface FortniteApiCosmetic {
  id: string;
  name: string;
  type: string | null;
  rarity: string | null;
  setName: string | null;
  releaseDate: string | null;
}

export interface FortniteApiBattlePass {
  season: string | null;
  title: string | null;
  items: FortniteApiCosmetic[];
}

export interface FortniteApiPlayerStats {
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

export interface FortniteApiReplay {
  matchId: string;
  mode: string | null;
  map: string | null;
  startedAt: string | null;
  durationSeconds: number | null;
  playerCount: number | null;
  eliminations: number | null;
  placement: number | null;
}

export interface FortniteApiEvent {
  id: string;
  name: string;
  status: string | null;
  mode: string | null;
  startsAt: string | null;
  endsAt: string | null;
  playerCount: number | null;
}

export interface FortniteApiLeaderboardEntry {
  rank: number | null;
  displayName: string | null;
  points: number | null;
  wins: number | null;
}

export interface FortniteApiEvents {
  events: FortniteApiEvent[];
  selectedEventId: string | null;
  leaderboardStatus: "NOT_REQUESTED" | "LIVE" | "TIER_LOCKED" | "UNAVAILABLE";
  leaderboard: FortniteApiLeaderboardEntry[];
}

export interface FortniteApiShopFilters {
  type?: string;
  rarity?: string;
  section?: string;
  search?: string;
  lang?: string;
}

export interface FortniteApiWeaponFilters {
  type?: string;
  rarity?: string;
  search?: string;
}

export interface FortniteApiLiveResponse<T> {
  status: "LIVE" | "NOT_CONFIGURED" | "TIER_LOCKED" | "UNAVAILABLE";
  sourceId: "api_fortnite_com";
  messageCode:
    | "API_KEY_NOT_CONFIGURED"
    | "TIER_LOCKED"
    | "UPSTREAM_UNAVAILABLE"
    | "RIGHTS_NOT_CLEARED"
    | null;
  tierLocked: boolean;
  unavailable: boolean;
  cachedAt: string | null;
  expiresAt: string | null;
  data: T;
}

export type FortniteAccountType = "epic" | "psn" | "xbl";

export interface FortnitePlayerStatsLine {
  wins: number;
  winRate: number;
  kd: number;
  matches: number;
  kills: number;
}

export interface FortnitePlayerStats {
  accountName: string;
  level: number | null;
  overall: FortnitePlayerStatsLine;
  modes: Partial<
    Record<"solo" | "duo" | "squad", FortnitePlayerStatsLine>
  >;
}

interface ApiEnvelope<T> {
  data: T;
  meta: {
    requestId: string;
    version: "1";
  };
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:4000/api/v1";

const attachmentSlots: readonly AttachmentSlot[] = [
  "MUZZLE",
  "BARREL",
  "UNDERBARREL",
  "MAGAZINE",
  "GRIP_OR_OPTIC",
];

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLocalizedText(value: unknown): value is LocalizedText {
  return (
    isRecord(value) &&
    typeof value.de === "string" &&
    typeof value.en === "string"
  );
}

function isDataIntelGameSlug(value: unknown): value is DataIntelGameSlug {
  return (
    value === "warzone" ||
    value === "bf6" ||
    value === "apex" ||
    value === "fortnite"
  );
}

function isDataIntelProposal(value: unknown): value is DataIntelProposal {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isDataIntelGameSlug(value.gameSlug) &&
    (value.entityType === "WEAPON" ||
      value.entityType === "ATTACHMENT" ||
      value.entityType === "PATCH_NOTE") &&
    typeof value.entityName === "string" &&
    (value.changeType === "BUFF" ||
      value.changeType === "NERF" ||
      value.changeType === "ADJUSTED" ||
      value.changeType === "NEW") &&
    typeof value.previousValue === "string" &&
    typeof value.proposedValue === "string" &&
    (typeof value.sourceName === "string" || value.sourceName === null) &&
    (typeof value.licenseType === "string" || value.licenseType === null) &&
    (value.qualityStatus === "SOURCE_CONFIRMED" ||
      value.qualityStatus === "MULTI_SOURCE_CONFIRMED" ||
      value.qualityStatus === "AI_ESTIMATE" ||
      value.qualityStatus === "EDITORIAL_APPROVED") &&
    isLocalizedText(value.aiSummary) &&
    isFiniteNumber(value.aiConfidence) &&
    value.aiConfidence >= 0 &&
    value.aiConfidence <= 100 &&
    (value.reviewStatus === "PENDING" ||
      value.reviewStatus === "APPROVED" ||
      value.reviewStatus === "REJECTED") &&
    typeof value.createdAt === "string" &&
    typeof value.isExample === "boolean" &&
    (typeof value.reviewedAt === "string" || value.reviewedAt === null) &&
    (typeof value.reviewerNote === "string" || value.reviewerNote === null)
  );
}

function isDataIntelProposals(
  value: unknown,
): value is DataIntelProposal[] {
  return Array.isArray(value) && value.every(isDataIntelProposal);
}

function isDataIntelDecisionResult(
  value: unknown,
): value is DataIntelDecisionResult {
  return (
    isRecord(value) &&
    isDataIntelProposal(value.proposal) &&
    value.actorType === "EDITORIAL_HUMAN" &&
    typeof value.reviewedAt === "string" &&
    (typeof value.reviewerNote === "string" || value.reviewerNote === null) &&
    (typeof value.publicationLogId === "string" ||
      value.publicationLogId === null)
  );
}

function isWeaponClass(value: unknown): value is WeaponClass {
  return value === "AR" || value === "SMG" || value === "SNIPER";
}

function isMetaTier(value: unknown): value is MetaTier {
  return value === "TOP_META" || value === "META" || value === "CONTENDER";
}

function isImpactType(value: unknown): value is ImpactType {
  return value === "BUFF" || value === "NERF" || value === "ADJUSTED";
}

function isAttachmentSlot(value: unknown): value is AttachmentSlot {
  return (
    value === "MUZZLE" ||
    value === "BARREL" ||
    value === "UNDERBARREL" ||
    value === "MAGAZINE" ||
    value === "GRIP_OR_OPTIC"
  );
}

function isAttachmentCategory(value: unknown): value is AttachmentCategory {
  return (
    value === "STANDARD" ||
    value === "APEX" ||
    value === "CONVERSION_KIT" ||
    value === "AFTERMARKET"
  );
}

function isBuildMode(value: unknown): value is BuildMode {
  return value === "CASUAL" || value === "COMPETITIVE";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isBuildStats(value: unknown): value is BuildStats {
  return (
    isRecord(value) &&
    isFiniteNumber(value.ttkMs) &&
    isFiniteNumber(value.adsMs) &&
    isFiniteNumber(value.effectiveRangeM) &&
    isFiniteNumber(value.recoilRating)
  );
}

function isMetaAttachment(value: unknown): value is MetaAttachment {
  return (
    isRecord(value) &&
    isAttachmentSlot(value.slot) &&
    isLocalizedText(value.name) &&
    (value.attachmentCategory === undefined ||
      isAttachmentCategory(value.attachmentCategory))
  );
}

function isConnectorSyncStatus(value: unknown): value is ConnectorSyncStatus {
  return (
    value === "NOT_CONFIGURED" ||
    value === "NEVER_SYNCED" ||
    value === "RUNNING" ||
    value === "SUCCEEDED" ||
    value === "PARTIAL" ||
    value === "FAILED"
  );
}

function isConnectorSyncSummary(
  value: unknown,
): value is ConnectorSyncSummary {
  return (
    isRecord(value) &&
    isDataIntelGameSlug(value.gameSlug) &&
    typeof value.sourceName === "string" &&
    typeof value.licenseType === "string" &&
    typeof value.commercialUseAllowed === "boolean" &&
    typeof value.licenseReviewed === "boolean" &&
    typeof value.configured === "boolean" &&
    isConnectorSyncStatus(value.status) &&
    (typeof value.lastSyncAt === "string" || value.lastSyncAt === null) &&
    isFiniteNumber(value.recordsSeen) &&
    isFiniteNumber(value.autoPublishedCount) &&
    isFiniteNumber(value.quarantinedCount) &&
    (typeof value.error === "string" || value.error === null)
  );
}

function isDataIntelPipelineEntry(
  value: unknown,
): value is DataIntelPipelineEntry {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isDataIntelGameSlug(value.gameSlug) &&
    typeof value.sourceName === "string" &&
    typeof value.licenseType === "string" &&
    typeof value.externalId === "string" &&
    (value.entityType === "WEAPON" ||
      value.entityType === "ATTACHMENT" ||
      value.entityType === "PATCH_NOTE" ||
      value.entityType === "INVALID") &&
    typeof value.entityName === "string" &&
    (value.outcome === "AUTO_PUBLISHED" || value.outcome === "QUARANTINE") &&
    (typeof value.quarantineReason === "string" ||
      value.quarantineReason === null) &&
    (typeof value.changeType === "string" || value.changeType === null) &&
    (typeof value.previousValue === "string" ||
      value.previousValue === null) &&
    (typeof value.proposedValue === "string" ||
      value.proposedValue === null) &&
    typeof value.createdAt === "string"
  );
}

function isDataIntelStatus(value: unknown): value is DataIntelStatus {
  return (
    isRecord(value) &&
    value.operatingMode === "automatic" &&
    value.publicationRule === "auto_with_guardrails" &&
    value.aiCanPublish === false &&
    (value.executionStatus === "IDLE" ||
      value.executionStatus === "RUNNING") &&
    typeof value.liveIngestionEnabled === "boolean" &&
    isFiniteNumber(value.autoPublishedCount) &&
    isFiniteNumber(value.quarantinedCount) &&
    Array.isArray(value.connectors) &&
    value.connectors.every(isConnectorSyncSummary) &&
    Array.isArray(value.recentEntries) &&
    value.recentEntries.every(isDataIntelPipelineEntry)
  );
}

function isAutoSyncResult(value: unknown): value is AutoSyncResult {
  return (
    isRecord(value) &&
    typeof value.startedAt === "string" &&
    typeof value.completedAt === "string" &&
    isFiniteNumber(value.autoPublishedCount) &&
    isFiniteNumber(value.quarantinedCount) &&
    Array.isArray(value.connectors) &&
    value.connectors.every(isConnectorSyncSummary)
  );
}

function isFortniteMeta(value: unknown): value is FortniteMeta {
  if (
    !isRecord(value) ||
    value.gameSlug !== "fortnite" ||
    (value.status !== "LIVE" && value.status !== "IN_DEVELOPMENT") ||
    (typeof value.lastSyncedAt !== "string" &&
      value.lastSyncedAt !== null) ||
    !isRecord(value.cache) ||
    (value.cache.mode !== "LIVE_TTL" && value.cache.mode !== "PERSISTED") ||
    (value.cache.cachedAt !== null &&
      (typeof value.cache.cachedAt !== "string" ||
        Number.isNaN(Date.parse(value.cache.cachedAt)))) ||
    (value.cache.expiresAt !== null &&
      (typeof value.cache.expiresAt !== "string" ||
        Number.isNaN(Date.parse(value.cache.expiresAt)))) ||
    !isRecord(value.source) ||
    value.source.sourceName !== "Fortnite-API (Public JSON)" ||
    value.source.licenseType !== "Public API Metadata" ||
    value.source.commercialUseAllowed !== true ||
    value.source.licenseReviewed !== true ||
    !Array.isArray(value.pois) ||
    !Array.isArray(value.news) ||
    !Array.isArray(value.playlists)
  ) {
    return false;
  }
  if (
    value.mapImages !== undefined &&
    value.mapImages !== null &&
    (!isRecord(value.mapImages) ||
      (value.mapImages.blank !== null &&
        typeof value.mapImages.blank !== "string") ||
      (value.mapImages.pois !== null &&
        typeof value.mapImages.pois !== "string"))
  ) {
    return false;
  }
  if (
    (value.status === "LIVE" &&
      (typeof value.lastSyncedAt !== "string" ||
        Number.isNaN(Date.parse(value.lastSyncedAt)) ||
        value.pois.length === 0 ||
        value.news.length === 0 ||
        value.playlists.length === 0)) ||
    (value.status === "IN_DEVELOPMENT" && value.lastSyncedAt !== null)
  ) {
    return false;
  }

  const isPoi = (poi: unknown): poi is FortniteMapPoi =>
    isRecord(poi) &&
    typeof poi.id === "string" &&
    isLocalizedText(poi.name) &&
    isRecord(poi.location) &&
    isFiniteNumber(poi.location.x) &&
    isFiniteNumber(poi.location.y);
  const isNews = (news: unknown): news is FortniteBrNews =>
    isRecord(news) &&
    typeof news.id === "string" &&
    isLocalizedText(news.title) &&
    isLocalizedText(news.body) &&
    typeof news.date === "string" &&
    !Number.isNaN(Date.parse(news.date));
  const isPlaylist = (playlist: unknown): playlist is FortnitePlaylist =>
    isRecord(playlist) &&
    typeof playlist.id === "string" &&
    isLocalizedText(playlist.name) &&
    isLocalizedText(playlist.description) &&
    isFiniteNumber(playlist.maxPlayers) &&
    Number.isSafeInteger(playlist.maxPlayers) &&
    playlist.maxPlayers >= 1 &&
    playlist.maxPlayers <= 200 &&
    Array.isArray(playlist.modes) &&
    playlist.modes.length > 0 &&
    playlist.modes.every(
      (mode) =>
        mode === "BATTLE_ROYALE" ||
        mode === "ZERO_BUILD" ||
        mode === "RANKED",
    );

  return (
    value.pois.every(isPoi) &&
    value.news.every(isNews) &&
    value.playlists.every(isPlaylist)
  );
}

function isFortniteApiMap(value: unknown): value is FortniteApiMap {
  if (
    !isRecord(value) ||
    (value.mode !== null && typeof value.mode !== "string") ||
    (value.imageDimensions !== null &&
      (!isRecord(value.imageDimensions) ||
        (value.imageDimensions.width !== null &&
          !isFiniteNumber(value.imageDimensions.width)) ||
        (value.imageDimensions.height !== null &&
          !isFiniteNumber(value.imageDimensions.height)))) ||
    !Array.isArray(value.pois)
  ) {
    return false;
  }
  const bounds = value.worldBounds;
  const validBounds =
    bounds === null ||
    (isRecord(bounds) &&
      isFiniteNumber(bounds.minX) &&
      isFiniteNumber(bounds.maxX) &&
      isFiniteNumber(bounds.minY) &&
      isFiniteNumber(bounds.maxY) &&
      bounds.minX < bounds.maxX &&
      bounds.minY < bounds.maxY);
  return (
    validBounds &&
    value.pois.every(
      (poi) =>
        isRecord(poi) &&
        typeof poi.id === "string" &&
        typeof poi.name === "string" &&
        isFiniteNumber(poi.x) &&
        isFiniteNumber(poi.y) &&
        (poi.category === null || typeof poi.category === "string"),
    )
  );
}

function isFortniteApiWeapon(value: unknown): value is FortniteApiWeapon {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.category === null || typeof value.category === "string") &&
    (value.weaponClass === null || typeof value.weaponClass === "string") &&
    (value.rarity === null || typeof value.rarity === "string") &&
    (value.damage === null || isFiniteNumber(value.damage)) &&
    (value.fireRate === null || isFiniteNumber(value.fireRate)) &&
    (value.magazineSize === null || isFiniteNumber(value.magazineSize)) &&
    (value.reloadTime === null || isFiniteNumber(value.reloadTime))
  );
}

function isFortniteApiShopOffer(value: unknown): value is FortniteApiShopOffer {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.itemType === null || typeof value.itemType === "string") &&
    (value.category === null || typeof value.category === "string") &&
    (value.rarity === null || typeof value.rarity === "string") &&
    (value.section === null || typeof value.section === "string") &&
    (value.price === null || isFiniteNumber(value.price)) &&
    (value.currency === null || typeof value.currency === "string") &&
    (value.setName === null || typeof value.setName === "string") &&
    (value.releaseDate === null || typeof value.releaseDate === "string")
  );
}

function isFortniteApiCosmetic(
  value: unknown,
): value is FortniteApiCosmetic {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.type === null || typeof value.type === "string") &&
    (value.rarity === null || typeof value.rarity === "string") &&
    (value.setName === null || typeof value.setName === "string") &&
    (value.releaseDate === null || typeof value.releaseDate === "string")
  );
}

function isFortniteApiBattlePass(
  value: unknown,
): value is FortniteApiBattlePass {
  return (
    isRecord(value) &&
    (value.season === null || typeof value.season === "string") &&
    (value.title === null || typeof value.title === "string") &&
    Array.isArray(value.items) &&
    value.items.every(isFortniteApiCosmetic)
  );
}

function isFortniteApiPlayerStats(
  value: unknown,
): value is FortniteApiPlayerStats {
  const nullableNumbers = ["wins", "kills", "matches", "kd", "winRate"] as const;
  return (
    isRecord(value) &&
    (value.accountId === null || typeof value.accountId === "string") &&
    (value.displayName === null || typeof value.displayName === "string") &&
    nullableNumbers.every(
      (metric) => value[metric] === null || isFiniteNumber(value[metric]),
    ) &&
    (value.rankedRank === null || typeof value.rankedRank === "string") &&
    (value.rankedDivision === null ||
      typeof value.rankedDivision === "string") &&
    (value.level === null || isFiniteNumber(value.level))
  );
}

function isFortniteApiReplay(value: unknown): value is FortniteApiReplay {
  return (
    isRecord(value) &&
    typeof value.matchId === "string" &&
    (value.mode === null || typeof value.mode === "string") &&
    (value.map === null || typeof value.map === "string") &&
    (value.startedAt === null || typeof value.startedAt === "string") &&
    (value.durationSeconds === null ||
      isFiniteNumber(value.durationSeconds)) &&
    (value.playerCount === null || isFiniteNumber(value.playerCount)) &&
    (value.eliminations === null || isFiniteNumber(value.eliminations)) &&
    (value.placement === null || isFiniteNumber(value.placement))
  );
}

function isFortniteApiEvent(value: unknown): value is FortniteApiEvent {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.status === null || typeof value.status === "string") &&
    (value.mode === null || typeof value.mode === "string") &&
    (value.startsAt === null || typeof value.startsAt === "string") &&
    (value.endsAt === null || typeof value.endsAt === "string") &&
    (value.playerCount === null || isFiniteNumber(value.playerCount))
  );
}

function isFortniteApiLeaderboardEntry(
  value: unknown,
): value is FortniteApiLeaderboardEntry {
  return (
    isRecord(value) &&
    (value.rank === null || isFiniteNumber(value.rank)) &&
    (value.displayName === null || typeof value.displayName === "string") &&
    (value.points === null || isFiniteNumber(value.points)) &&
    (value.wins === null || isFiniteNumber(value.wins))
  );
}

function isFortniteApiEvents(value: unknown): value is FortniteApiEvents {
  return (
    isRecord(value) &&
    Array.isArray(value.events) &&
    value.events.every(isFortniteApiEvent) &&
    (value.selectedEventId === null ||
      typeof value.selectedEventId === "string") &&
    (value.leaderboardStatus === "NOT_REQUESTED" ||
      value.leaderboardStatus === "LIVE" ||
      value.leaderboardStatus === "TIER_LOCKED" ||
      value.leaderboardStatus === "UNAVAILABLE") &&
    Array.isArray(value.leaderboard) &&
    value.leaderboard.every(isFortniteApiLeaderboardEntry)
  );
}

function isFortniteApiLiveResponse<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
): value is FortniteApiLiveResponse<T> {
  if (
    !isRecord(value) ||
    (value.status !== "LIVE" &&
      value.status !== "NOT_CONFIGURED" &&
      value.status !== "TIER_LOCKED" &&
      value.status !== "UNAVAILABLE") ||
    value.sourceId !== "api_fortnite_com" ||
    (value.messageCode !== null &&
      value.messageCode !== "API_KEY_NOT_CONFIGURED" &&
      value.messageCode !== "TIER_LOCKED" &&
      value.messageCode !== "UPSTREAM_UNAVAILABLE" &&
      value.messageCode !== "RIGHTS_NOT_CLEARED") ||
    (value.cachedAt !== null &&
      (typeof value.cachedAt !== "string" ||
        Number.isNaN(Date.parse(value.cachedAt)))) ||
    (value.expiresAt !== null &&
      (typeof value.expiresAt !== "string" ||
        Number.isNaN(Date.parse(value.expiresAt)))) ||
    typeof value.tierLocked !== "boolean" ||
    typeof value.unavailable !== "boolean" ||
    !isData(value.data)
  ) {
    return false;
  }
  return (
    (value.status === "LIVE" &&
      value.messageCode === null &&
      !value.tierLocked &&
      !value.unavailable) ||
    (value.status === "NOT_CONFIGURED" &&
      value.messageCode === "API_KEY_NOT_CONFIGURED" &&
      !value.tierLocked &&
      !value.unavailable) ||
    (value.status === "TIER_LOCKED" &&
      value.messageCode === "TIER_LOCKED" &&
      value.tierLocked &&
      !value.unavailable) ||
    (value.status === "UNAVAILABLE" &&
      (value.messageCode === "UPSTREAM_UNAVAILABLE" ||
        value.messageCode === "RIGHTS_NOT_CLEARED") &&
      !value.tierLocked &&
      value.unavailable)
  );
}

function isFortnitePlayerStatsLine(
  value: unknown,
): value is FortnitePlayerStatsLine {
  return (
    isRecord(value) &&
    isFiniteNumber(value.wins) &&
    isFiniteNumber(value.winRate) &&
    isFiniteNumber(value.kd) &&
    isFiniteNumber(value.matches) &&
    isFiniteNumber(value.kills)
  );
}

function isFortnitePlayerStats(value: unknown): value is FortnitePlayerStats {
  if (
    !isRecord(value) ||
    typeof value.accountName !== "string" ||
    value.accountName.trim().length === 0 ||
    (value.level !== null && !isFiniteNumber(value.level)) ||
    !isFortnitePlayerStatsLine(value.overall)
  ) {
    return false;
  }

  const modes = value.modes;
  if (!isRecord(modes)) {
    return false;
  }

  return (["solo", "duo", "squad"] as const).every(
    (mode) => modes[mode] === undefined || isFortnitePlayerStatsLine(modes[mode]),
  );
}

function isEditorialBuild(
  value: unknown,
  expectedMode: BuildMode,
): value is EditorialBuild {
  if (
    !isRecord(value) ||
    value.mode !== expectedMode ||
    value.buildType !== "EDITORIAL" ||
    !isLocalizedText(value.title) ||
    typeof value.shareCode !== "string" ||
    !Array.isArray(value.attachments) ||
    value.attachments.length !== attachmentSlots.length ||
    !value.attachments.every(isMetaAttachment) ||
    !isBuildStats(value.stats)
  ) {
    return false;
  }

  const slots = new Set(value.attachments.map((attachment) => attachment.slot));
  return attachmentSlots.every((slot) => slots.has(slot));
}

function isLatestImpact(value: unknown): value is LatestImpact | null {
  if (value === null) {
    return true;
  }

  return (
    isRecord(value) &&
    isImpactType(value.impactType) &&
    typeof value.patchId === "string" &&
    typeof value.versionLabel === "string" &&
    isFiniteNumber(value.sequenceNumber) &&
    isLocalizedText(value.summary)
  );
}

function isMetaWeapon(value: unknown): value is MetaWeapon {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.slug !== "string" ||
    typeof value.name !== "string" ||
    !isWeaponClass(value.weaponClass) ||
    !isMetaTier(value.tier) ||
    !isLatestImpact(value.latestImpact) ||
    !isRecord(value.editorialBuilds)
  ) {
    return false;
  }

  return (
    isEditorialBuild(value.editorialBuilds.CASUAL, "CASUAL") &&
    isEditorialBuild(value.editorialBuilds.COMPETITIVE, "COMPETITIVE")
  );
}

function isWarzoneMetaCatalog(value: unknown): value is WarzoneMetaCatalog {
  return (
    isRecord(value) &&
    value.source === "CURATED_SEED" &&
    Array.isArray(value.weapons) &&
    value.weapons.length === 6 &&
    value.weapons.every(isMetaWeapon)
  );
}

function isApiEnvelope<T>(
  value: unknown,
  isData: (data: unknown) => data is T,
): value is ApiEnvelope<T> {
  return (
    isRecord(value) &&
    isData(value.data) &&
    isRecord(value.meta) &&
    typeof value.meta.requestId === "string" &&
    value.meta.version === "1"
  );
}

export function isShareBuildPayload(
  value: unknown,
): value is ShareBuildPayload {
  if (
    !isRecord(value) ||
    typeof value.weaponSlug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.weaponSlug) ||
    !isBuildMode(value.mode) ||
    typeof value.title !== "string" ||
    value.title.length === 0 ||
    value.title.length > 80 ||
    !Array.isArray(value.attachments) ||
    value.attachments.length !== attachmentSlots.length ||
    !value.attachments.every(isMetaAttachment)
  ) {
    return false;
  }

  const slots = new Set(value.attachments.map((attachment) => attachment.slot));
  return attachmentSlots.every((slot) => slots.has(slot));
}

function isValidatedWarzoneShare(
  value: unknown,
): value is ValidatedWarzoneShare {
  if (
    !isRecord(value) ||
    !isMetaWeapon(value.weapon) ||
    !isRecord(value.build) ||
    !isBuildMode(value.build.mode) ||
    typeof value.build.title !== "string" ||
    typeof value.build.shareCode !== "string" ||
    !Array.isArray(value.build.attachments) ||
    value.build.attachments.length !== attachmentSlots.length ||
    !value.build.attachments.every(isMetaAttachment) ||
    !isBuildStats(value.build.stats)
  ) {
    return false;
  }

  const slots = new Set(
    value.build.attachments.map((attachment) => attachment.slot),
  );
  return attachmentSlots.every((slot) => slots.has(slot));
}

async function fetchApiData<T>(
  path: string,
  isData: (data: unknown) => data is T,
  init?: RequestInit,
  adminToken?: string,
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (adminToken !== undefined) {
    headers.set("x-admin-token", adminToken);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: "no-store",
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new ApiRequestError(
      `WARxHUB API request failed with status ${response.status}.`,
      response.status,
    );
  }

  const payload: unknown = await response.json();
  if (!isApiEnvelope(payload, isData)) {
    throw new ApiRequestError("The WARxHUB API returned an invalid response.");
  }

  return payload.data;
}

export function fetchWarzoneMeta(
  signal?: AbortSignal,
): Promise<WarzoneMetaCatalog> {
  return fetchApiData(
    "/games/warzone/meta",
    isWarzoneMetaCatalog,
    { signal },
  );
}

export function fetchFortniteMeta(
  signal?: AbortSignal,
): Promise<FortniteMeta> {
  return fetchApiData("/games/fortnite/meta", isFortniteMeta, { signal });
}

function queryString(values: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string" && value.trim()) {
      query.set(key, value.trim());
    }
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function fetchFortniteMap(
  mode = "br",
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiMap>> {
  return fetchApiData(
    `/games/fortnite/map${queryString({ mode })}`,
    (value): value is FortniteApiLiveResponse<FortniteApiMap> =>
      isFortniteApiLiveResponse(value, isFortniteApiMap),
    { signal },
  );
}

export function fetchFortniteWeapons(
  filters: FortniteApiWeaponFilters = {},
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiWeapon[]>> {
  return fetchApiData(
    `/games/fortnite/weapons${queryString(filters)}`,
    (value): value is FortniteApiLiveResponse<FortniteApiWeapon[]> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiWeapon[] =>
          Array.isArray(data) && data.every(isFortniteApiWeapon),
      ),
    { signal },
  );
}

export function fetchFortniteShop(
  filters: FortniteApiShopFilters = {},
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiShopOffer[]>> {
  return fetchApiData(
    `/games/fortnite/shop${queryString(filters)}`,
    (value): value is FortniteApiLiveResponse<FortniteApiShopOffer[]> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiShopOffer[] =>
          Array.isArray(data) && data.every(isFortniteApiShopOffer),
      ),
    { signal },
  );
}

export function fetchFortniteBattlePass(
  lang = "en",
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiBattlePass>> {
  return fetchApiData(
    `/games/fortnite/battlepass${queryString({ lang })}`,
    (value): value is FortniteApiLiveResponse<FortniteApiBattlePass> =>
      isFortniteApiLiveResponse(value, isFortniteApiBattlePass),
    { signal },
  );
}

export function fetchFortniteCosmetics(
  search?: string,
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiCosmetic[]>> {
  return fetchApiData(
    `/games/fortnite/cosmetics${queryString({ search })}`,
    (value): value is FortniteApiLiveResponse<FortniteApiCosmetic[]> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiCosmetic[] =>
          Array.isArray(data) && data.every(isFortniteApiCosmetic),
      ),
    { signal },
  );
}

export function fetchFortniteCosmetic(
  id: string,
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiCosmetic | null>> {
  return fetchApiData(
    `/games/fortnite/cosmetics/${encodeURIComponent(id)}`,
    (value): value is FortniteApiLiveResponse<FortniteApiCosmetic | null> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiCosmetic | null =>
          data === null || isFortniteApiCosmetic(data),
      ),
    { signal },
  );
}

export function fetchFortnitePlayerStats(
  lookup: string | { displayName?: string; accountId?: string },
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiPlayerStats | null>> {
  const values =
    typeof lookup === "string" ? { displayName: lookup } : lookup;
  return fetchApiData(
    `/games/fortnite/player-stats${queryString(values)}`,
    (value): value is FortniteApiLiveResponse<FortniteApiPlayerStats | null> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiPlayerStats | null =>
          data === null || isFortniteApiPlayerStats(data),
      ),
    { signal },
  );
}

export function fetchFortniteReplay(
  matchId: string,
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiReplay | null>> {
  return fetchApiData(
    `/games/fortnite/replays/${encodeURIComponent(matchId)}`,
    (value): value is FortniteApiLiveResponse<FortniteApiReplay | null> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiReplay | null =>
          data === null || isFortniteApiReplay(data),
      ),
    { signal },
  );
}

export function fetchFortniteEvents(
  eventId?: string,
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiEvents>> {
  return fetchApiData(
    `/games/fortnite/events${queryString({ eventId })}`,
    (value): value is FortniteApiLiveResponse<FortniteApiEvents> =>
      isFortniteApiLiveResponse(value, isFortniteApiEvents),
    { signal },
  );
}

export function fetchLegacyFortnitePlayerStats(
  name: string,
  accountType: FortniteAccountType,
  signal?: AbortSignal,
): Promise<FortnitePlayerStats> {
  const query = new URLSearchParams({ name, accountType });
  return fetchApiData(
    `/games/fortnite/stats?${query.toString()}`,
    isFortnitePlayerStats,
    { signal },
  );
}

export function fetchWarzoneWeapon(
  slug: string,
  signal?: AbortSignal,
): Promise<MetaWeapon> {
  return fetchApiData(
    `/games/warzone/weapons/${encodeURIComponent(slug)}`,
    isMetaWeapon,
    { signal },
  );
}

export function validateWarzoneShare(
  payload: ShareBuildPayload,
): Promise<ValidatedWarzoneShare> {
  return fetchApiData("/games/warzone/builds/validate-share", isValidatedWarzoneShare, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function fetchDataIntelProposals(
  adminToken: string,
  signal?: AbortSignal,
): Promise<DataIntelProposal[]> {
  return fetchApiData(
    "/data-intel/proposals",
    isDataIntelProposals,
    { signal },
    adminToken,
  );
}

export function submitDataIntelDecision(
  adminToken: string,
  proposalId: string,
  decision: DataIntelDecision,
  reviewerNote?: string,
): Promise<DataIntelDecisionResult> {
  return fetchApiData(
    `/data-intel/proposals/${encodeURIComponent(proposalId)}/decision`,
    isDataIntelDecisionResult,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        decision,
        ...(reviewerNote === undefined ? {} : { reviewerNote }),
      }),
    },
    adminToken,
  );
}

export function fetchDataIntelStatus(
  adminToken: string,
  signal?: AbortSignal,
): Promise<DataIntelStatus> {
  return fetchApiData(
    "/data-intel/status",
    isDataIntelStatus,
    { signal },
    adminToken,
  );
}

export function triggerDataIntelSync(
  adminToken: string,
): Promise<AutoSyncResult> {
  return fetchApiData(
    "/data-intel/sync",
    isAutoSyncResult,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    },
    adminToken,
  );
}

// ============================================================================
// Fortnite Live API – Stage 3 Types (3D Shop, Replay Tracks, Studio Tools)
// ============================================================================

export interface FortniteApiShopModel {
  id: string;
  name: string;
  itemType: string | null;
  rarity: string | null;
  setName: string | null;
  format: "GLTF" | "GLB" | "UNKNOWN";
  assetUrl: string | null;
  assetUrlStatus:
    | "AVAILABLE"
    | "NO_MODEL"
    | "INVALID_URL"
    | "RIGHTS_RESTRICTED";
  contentType: string | null;
  fileSizeBytes: number | null;
  version: string | null;
}

export interface FortniteApiShop3dData {
  models: FortniteApiShopModel[];
  assetRightsStatus: "CLEARED" | "RESTRICTED";
}

export interface FortniteApiReplayWaypoint {
  x: number;
  y: number;
  z: number | null;
  at: string | null;
  eventType: string | null;
}

export interface FortniteApiReplayTrack {
  playerId: string | null;
  displayName: string | null;
  waypoints: FortniteApiReplayWaypoint[];
}

export interface FortniteApiReplayEvent {
  eventType: string;
  at: string | null;
  x: number | null;
  y: number | null;
  actor: string | null;
  target: string | null;
  item: string | null;
}

export interface FortniteApiStormZone {
  phase: number | null;
  at: string | null;
  centerX: number | null;
  centerY: number | null;
  radius: number | null;
}

export interface FortniteApiReplayTracksData {
  matchId: string;
  tracks: FortniteApiReplayTrack[];
  stormZones: FortniteApiStormZone[];
  eliminations: FortniteApiReplayEvent[];
  lootEvents: FortniteApiReplayEvent[];
}

export interface FortniteApiStudioEntry {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  status: string | null;
  version: string | null;
  updatedAt: string | null;
}

export interface FortniteApiStudioToolsData {
  marshal: FortniteApiLiveResponse<FortniteApiStudioEntry[]>;
  uefn: FortniteApiLiveResponse<FortniteApiStudioEntry[]>;
  uiPackages: FortniteApiLiveResponse<FortniteApiStudioEntry[]>;
}

// ============================================================================
// Fortnite Live API – Stage 3 Type Guards
// ============================================================================

function isFortniteApiShopModel(
  value: unknown,
): value is FortniteApiShopModel {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.itemType === null || typeof value.itemType === "string") &&
    (value.rarity === null || typeof value.rarity === "string") &&
    (value.setName === null || typeof value.setName === "string") &&
    (value.format === "GLTF" ||
      value.format === "GLB" ||
      value.format === "UNKNOWN") &&
    (value.assetUrl === null || typeof value.assetUrl === "string") &&
    (value.assetUrlStatus === "AVAILABLE" ||
      value.assetUrlStatus === "NO_MODEL" ||
      value.assetUrlStatus === "INVALID_URL" ||
      value.assetUrlStatus === "RIGHTS_RESTRICTED") &&
    (value.contentType === null || typeof value.contentType === "string") &&
    (value.fileSizeBytes === null || isFiniteNumber(value.fileSizeBytes)) &&
    (value.version === null || typeof value.version === "string")
  );
}

function isFortniteApiShop3dData(
  value: unknown,
): value is FortniteApiShop3dData {
  return (
    isRecord(value) &&
    (value.assetRightsStatus === "CLEARED" ||
      value.assetRightsStatus === "RESTRICTED") &&
    Array.isArray(value.models) &&
    value.models.every(isFortniteApiShopModel)
  );
}

function isFortniteApiReplayWaypoint(
  value: unknown,
): value is FortniteApiReplayWaypoint {
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    (value.z === null || isFiniteNumber(value.z)) &&
    (value.at === null || typeof value.at === "string") &&
    (value.eventType === null || typeof value.eventType === "string")
  );
}

function isFortniteApiReplayTrack(
  value: unknown,
): value is FortniteApiReplayTrack {
  return (
    isRecord(value) &&
    (value.playerId === null || typeof value.playerId === "string") &&
    (value.displayName === null || typeof value.displayName === "string") &&
    Array.isArray(value.waypoints) &&
    value.waypoints.every(isFortniteApiReplayWaypoint)
  );
}

function isFortniteApiReplayEvent(
  value: unknown,
): value is FortniteApiReplayEvent {
  return (
    isRecord(value) &&
    typeof value.eventType === "string" &&
    (value.at === null || typeof value.at === "string") &&
    (value.x === null || isFiniteNumber(value.x)) &&
    (value.y === null || isFiniteNumber(value.y)) &&
    (value.actor === null || typeof value.actor === "string") &&
    (value.target === null || typeof value.target === "string") &&
    (value.item === null || typeof value.item === "string")
  );
}

function isFortniteApiStormZone(
  value: unknown,
): value is FortniteApiStormZone {
  return (
    isRecord(value) &&
    (value.phase === null || isFiniteNumber(value.phase)) &&
    (value.at === null || typeof value.at === "string") &&
    (value.centerX === null || isFiniteNumber(value.centerX)) &&
    (value.centerY === null || isFiniteNumber(value.centerY)) &&
    (value.radius === null || isFiniteNumber(value.radius))
  );
}

function isFortniteApiReplayTracksData(
  value: unknown,
): value is FortniteApiReplayTracksData {
  return (
    isRecord(value) &&
    typeof value.matchId === "string" &&
    Array.isArray(value.tracks) &&
    value.tracks.every(isFortniteApiReplayTrack) &&
    Array.isArray(value.stormZones) &&
    value.stormZones.every(isFortniteApiStormZone) &&
    Array.isArray(value.eliminations) &&
    value.eliminations.every(isFortniteApiReplayEvent) &&
    Array.isArray(value.lootEvents) &&
    value.lootEvents.every(isFortniteApiReplayEvent)
  );
}

function isFortniteApiStudioEntry(
  value: unknown,
): value is FortniteApiStudioEntry {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.category === null || typeof value.category === "string") &&
    (value.description === null || typeof value.description === "string") &&
    (value.status === null || typeof value.status === "string") &&
    (value.version === null || typeof value.version === "string") &&
    (value.updatedAt === null || typeof value.updatedAt === "string")
  );
}

function isFortniteApiStudioToolsData(
  value: unknown,
): value is FortniteApiStudioToolsData {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isFortniteApiLiveResponse(value.marshal, (data) =>
      Array.isArray(data) && data.every(isFortniteApiStudioEntry),
    ) &&
    isFortniteApiLiveResponse(value.uefn, (data) =>
      Array.isArray(data) && data.every(isFortniteApiStudioEntry),
    ) &&
    isFortniteApiLiveResponse(value.uiPackages, (data) =>
      Array.isArray(data) && data.every(isFortniteApiStudioEntry),
    )
  );
}

// ============================================================================
// Fortnite Live API – Stage 3 Client Helpers
// ============================================================================

export function fetchFortniteShop3dModels(
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiShop3dData>> {
  return fetchApiData(
    `/games/fortnite/shop/3d`,
    (value): value is FortniteApiLiveResponse<FortniteApiShop3dData> =>
      isFortniteApiLiveResponse(value, isFortniteApiShop3dData),
    { signal },
  );
}

export function fetchFortniteReplayTracks(
  matchId: string,
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiReplayTracksData | null>> {
  return fetchApiData(
    `/games/fortnite/replays/${encodeURIComponent(matchId)}/tracks`,
    (value): value is FortniteApiLiveResponse<FortniteApiReplayTracksData | null> =>
      isFortniteApiLiveResponse(
        value,
        (data): data is FortniteApiReplayTracksData | null =>
          data === null || isFortniteApiReplayTracksData(data),
      ),
    { signal },
  );
}

export function fetchFortniteStudioTools(
  signal?: AbortSignal,
): Promise<FortniteApiLiveResponse<FortniteApiStudioToolsData>> {
  return fetchApiData(
    `/games/fortnite/studio-tools`,
    (value): value is FortniteApiLiveResponse<FortniteApiStudioToolsData> =>
      isFortniteApiLiveResponse(value, isFortniteApiStudioToolsData),
    { signal },
  );
}

export type FortniteIslandMapStatus =
  | "LIVE"
  | "RIGHTS_NOT_CLEARED"
  | "PUBLIC_DISABLED"
  | "UPSTREAM_UNAVAILABLE"
  | "NOT_CONFIGURED";

export interface FortniteIslandMapRights {
  approvalStatus: string;
  commercialAllowed: boolean;
  liveDisplayAllowed: boolean;
  imageHostingAllowed: boolean;
  publicEnabled: boolean;
}

export interface FortniteIslandMapPayload {
  sourceId: string;
  sourceName: string;
  season: string | null;
  imageBlankUrl: string | null;
  imagePoisUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  pois: Array<{
    id: string;
    name: string;
    category: "NAMED_LOCATION" | "LANDMARK" | "LOOT" | "NPC" | "EVENT";
    x: number;
    y: number;
    rawX: number;
    rawY: number;
  }>;
  attribution: string;
}

export interface FortniteIslandMapResponse {
  status: FortniteIslandMapStatus;
  messageCode: string | null;
  rights: FortniteIslandMapRights;
  data: FortniteIslandMapPayload | null;
  cache: { cachedAt: string | null; expiresAt: string | null };
}

/**
 * Fetches the rights-gated real island map. On a blocked payload `data` is
 * null by contract — the UI must show the blocked state instead of a map.
 */
export async function fetchFortniteIslandMap(): Promise<FortniteIslandMapResponse> {
  const response = await fetch(`${API_BASE_URL}/games/fortnite/island-map`, {
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  if (!response.ok) {
    throw new ApiRequestError(
      `Island map request failed with ${response.status}`,
      response.status,
    );
  }
  const body = (await response.json()) as
    | FortniteIslandMapResponse
    | { data: FortniteIslandMapResponse };
  // The backend wraps every payload in { data, meta }; unwrap it so callers
  // always see the island map contract itself.
  return "data" in body && body.data && "status" in body.data
    ? (body.data as FortniteIslandMapResponse)
    : (body as FortniteIslandMapResponse);
}

