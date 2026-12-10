import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  ApiFortniteBattlePass,
  ApiFortniteCosmetic,
  ApiFortniteReplayEvent,
  ApiFortniteReplayTrack,
  ApiFortniteReplayTracksData,
  ApiFortniteEvent,
  ApiFortniteEventsData,
  ApiFortniteLeaderboardEntry,
  ApiFortniteMapData,
  ApiFortniteShop3dData,
  ApiFortniteShopModel,
  ApiFortnitePlayerLookup,
  ApiFortnitePlayerStats,
  ApiFortnitePoi,
  ApiFortniteReplay,
  ApiFortniteShopFilters,
  ApiFortniteShopOffer,
  ApiFortniteStudioEntry,
  ApiFortniteStormZone,
  ApiFortniteWeapon,
  ApiFortniteWeaponFilters,
  ApiFortniteWorldBounds,
} from "./api-fortnite.types";

const API_BASE_URL = "https://prod.api-fortnite.com";
const REQUEST_TIMEOUT_MS = 6_000;

type JsonRecord = Record<string, unknown>;

export class ApiFortniteUpstreamError extends Error {
  constructor(
    readonly httpStatus: number | null,
    message: string,
  ) {
    super(message);
    this.name = "ApiFortniteUpstreamError";
  }

  get tierLocked(): boolean {
    return this.httpStatus === 403 || this.httpStatus === 404;
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown): JsonRecord | null {
  return isRecord(value) ? value : null;
}

function unwrapData(payload: unknown): unknown {
  const record = asRecord(payload);
  return record && "data" in record ? record.data : payload;
}

function nestedRecord(
  record: JsonRecord,
  keys: readonly string[],
): JsonRecord | null {
  for (const key of keys) {
    const candidate = asRecord(record[key]);
    if (candidate) {
      return candidate;
    }
  }
  return null;
}

function stringValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim().slice(0, 300);
  }
  if (isRecord(value)) {
    return (
      stringValue(value.displayName) ??
      stringValue(value.name) ??
      stringValue(value.label) ??
      stringValue(value.value)
    );
  }
  return null;
}

function firstString(
  record: JsonRecord,
  keys: readonly string[],
): string | null {
  for (const key of keys) {
    const value = stringValue(record[key]);
    if (value !== null) {
      return value;
    }
  }
  return null;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

function firstNumber(
  records: readonly JsonRecord[],
  keys: readonly string[],
): number | null {
  for (const record of records) {
    for (const key of keys) {
      const value = numberValue(record[key]);
      if (value !== null) {
        return value;
      }
    }
  }
  return null;
}

function firstArray(record: JsonRecord, keys: readonly string[]): unknown[] {
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value;
    }
  }
  return [];
}

function findArray(
  record: JsonRecord,
  keys: readonly string[],
): unknown[] | null {
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value;
    }
  }
  return null;
}

function normalizedRows(
  payload: unknown,
  keys: readonly string[],
): unknown[] | null {
  const data = unwrapData(payload);
  if (Array.isArray(data)) {
    return data;
  }
  const record = asRecord(data);
  if (!record) {
    return null;
  }
  const containers = [
    record,
    nestedRecord(record, [
      "shop",
      "store",
      "weapons",
      "cosmetics",
      "events",
      "leaderboard",
      "data",
      "result",
    ]),
  ];
  for (const container of containers) {
    if (container) {
      const rows = findArray(container, keys);
      if (rows !== null) {
        return rows;
      }
    }
  }
  return null;
}

function requireRows(payload: unknown, keys: readonly string[]): unknown[] {
  const rows = normalizedRows(payload, keys);
  if (rows === null) {
    throw new ApiFortniteUpstreamError(
      null,
      "The Fortnite live source returned an unsupported data shape.",
    );
  }
  return rows;
}

function normalizeList<T>(
  rows: unknown[],
  normalize: (value: unknown, index: number) => T | null,
  entityName: string,
): T[] {
  const normalized = rows
    .map(normalize)
    .filter((value): value is T => value !== null);
  if (rows.length > 0 && normalized.length === 0) {
    throw new ApiFortniteUpstreamError(
      null,
      `The Fortnite live source returned an unsupported ${entityName} shape.`,
    );
  }
  return normalized;
}

function normalizeBounds(value: unknown): ApiFortniteWorldBounds | null {
  const bounds = asRecord(value);
  if (!bounds) {
    return null;
  }
  const min = asRecord(bounds.min);
  const max = asRecord(bounds.max);
  const x = asRecord(bounds.x);
  const y = asRecord(bounds.y);
  const normalized: ApiFortniteWorldBounds = {
    minX:
      numberValue(bounds.minX) ??
      numberValue(bounds.xMin) ??
      numberValue(bounds.left) ??
      numberValue(min?.x) ??
      numberValue(x?.min) ??
      Number.NaN,
    maxX:
      numberValue(bounds.maxX) ??
      numberValue(bounds.xMax) ??
      numberValue(bounds.right) ??
      numberValue(max?.x) ??
      numberValue(x?.max) ??
      Number.NaN,
    minY:
      numberValue(bounds.minY) ??
      numberValue(bounds.yMin) ??
      numberValue(bounds.bottom) ??
      numberValue(min?.y) ??
      numberValue(y?.min) ??
      Number.NaN,
    maxY:
      numberValue(bounds.maxY) ??
      numberValue(bounds.yMax) ??
      numberValue(bounds.top) ??
      numberValue(max?.y) ??
      numberValue(y?.max) ??
      Number.NaN,
  };
  if (
    !Number.isFinite(normalized.minX) ||
    !Number.isFinite(normalized.maxX) ||
    !Number.isFinite(normalized.minY) ||
    !Number.isFinite(normalized.maxY) ||
    normalized.minX >= normalized.maxX ||
    normalized.minY >= normalized.maxY
  ) {
    return null;
  }
  return normalized;
}

function normalizePoi(value: unknown, index: number): ApiFortnitePoi | null {
  const poi = asRecord(value);
  if (!poi) {
    return null;
  }
  const location = nestedRecord(poi, ["location", "coordinates", "position"]);
  const name = firstString(poi, ["name", "title", "displayName"]);
  const x = numberValue(location?.x) ?? numberValue(poi.x);
  const y = numberValue(location?.y) ?? numberValue(poi.y);
  if (name === null || x === null || y === null) {
    return null;
  }
  return {
    id: firstString(poi, ["id", "key", "slug"]) ?? `poi-${index + 1}`,
    name,
    x,
    y,
    category: firstString(poi, ["category", "type"]),
  };
}

function normalizeWeapon(value: unknown, index: number): ApiFortniteWeapon | null {
  const weapon = asRecord(value);
  if (!weapon) {
    return null;
  }
  const stats = nestedRecord(weapon, ["stats", "gameplayStats", "attributes"]);
  const name = firstString(weapon, ["name", "displayName", "title"]);
  if (name === null) {
    return null;
  }
  const statRecords = stats ? [stats, weapon] : [weapon];
  return {
    id: firstString(weapon, ["id", "key", "slug"]) ?? `weapon-${index + 1}`,
    name,
    category: firstString(weapon, ["category", "type"]),
    weaponClass: firstString(weapon, ["weaponClass", "class", "weaponType"]),
    rarity: firstString(weapon, ["rarity", "tier"]),
    damage: firstNumber(statRecords, ["damage", "baseDamage", "bodyDamage"]),
    fireRate: firstNumber(statRecords, [
      "fireRate",
      "fire_rate",
      "shotsPerSecond",
    ]),
    magazineSize: firstNumber(statRecords, [
      "magazineSize",
      "magazine_size",
      "clipSize",
    ]),
    reloadTime: firstNumber(statRecords, ["reloadTime", "reload_time"]),
  };
}

function normalizeCosmetic(
  value: unknown,
  index: number,
): ApiFortniteCosmetic | null {
  const cosmetic = asRecord(value);
  if (!cosmetic) {
    return null;
  }
  const name = firstString(cosmetic, ["name", "displayName", "title"]);
  if (name === null) {
    return null;
  }
  const set = nestedRecord(cosmetic, ["set", "series"]);
  return {
    id:
      firstString(cosmetic, ["id", "cosmeticId", "key", "slug"]) ??
      `cosmetic-${index + 1}`,
    name,
    type:
      firstString(cosmetic, ["type", "category"]) ??
      firstString(nestedRecord(cosmetic, ["type"]) ?? {}, ["displayValue", "name"]),
    rarity:
      firstString(cosmetic, ["rarity", "tier"]) ??
      firstString(nestedRecord(cosmetic, ["rarity"]) ?? {}, [
        "displayValue",
        "name",
      ]),
    setName: firstString(cosmetic, ["setName"]) ?? firstString(set ?? {}, [
      "name",
      "value",
    ]),
    releaseDate: firstString(cosmetic, [
      "releaseDate",
      "introduced",
      "added",
    ]),
  };
}

function normalizeShopOffer(
  value: unknown,
  index: number,
): ApiFortniteShopOffer | null {
  const offer = asRecord(value);
  if (!offer) {
    return null;
  }
  const item = nestedRecord(offer, ["item", "offer", "product"]);
  const record = item ? { ...offer, ...item } : offer;
  const name = firstString(record, ["name", "displayName", "title"]);
  if (name === null) {
    return null;
  }
  const priceRecord = nestedRecord(record, ["price", "cost"]);
  const set = nestedRecord(record, ["set", "series"]);
  const price =
    numberValue(record.price) ??
    numberValue(record.cost) ??
    numberValue(record.vbucks) ??
    numberValue(priceRecord?.amount) ??
    numberValue(priceRecord?.value);
  return {
    id:
      firstString(record, ["offerId", "id", "key", "slug"]) ??
      `offer-${index + 1}`,
    name,
    itemType: firstString(record, ["itemType", "type"]),
    category: firstString(record, ["category", "section", "shopCategory"]),
    rarity: firstString(record, ["rarity", "tier"]),
    section: firstString(record, ["section", "shopCategory", "category"]),
    price,
    currency:
      firstString(record, ["currency", "currencyCode"]) ??
      firstString(priceRecord ?? {}, ["currency", "currencyCode"]) ??
      (price === null ? null : "V-Bucks"),
    setName:
      firstString(record, ["setName"]) ??
      firstString(set ?? {}, ["name", "value"]),
    releaseDate: firstString(record, ["releaseDate", "introduced", "added"]),
  };
}

function normalizePlayerStats(
  payload: unknown,
  lookup: ApiFortnitePlayerLookup,
  progressPayload: unknown,
): ApiFortnitePlayerStats {
  const root = asRecord(unwrapData(payload)) ?? {};
  const profile = nestedRecord(root, ["profile", "player", "account"]) ?? root;
  const stats = nestedRecord(profile, ["stats", "season", "overall"]) ?? profile;
  const progressRoot = asRecord(unwrapData(progressPayload)) ?? {};
  const progress =
    nestedRecord(progressRoot, ["progress", "ranked", "rank"]) ?? progressRoot;
  const statRecords = [stats, profile, root, progress, progressRoot];
  return {
    accountId:
      firstString(profile, ["accountId", "account_id", "id"]) ??
      lookup.accountId ??
      null,
    displayName:
      firstString(profile, ["displayName", "name", "accountName"]) ??
      lookup.displayName ??
      null,
    wins: firstNumber(statRecords, ["wins", "victories", "matchWins"]),
    kills: firstNumber(statRecords, ["kills", "eliminations"]),
    matches: firstNumber(statRecords, ["matches", "matchesPlayed", "games"]),
    kd: firstNumber(statRecords, ["kd", "kdr", "killDeathRatio"]),
    winRate: firstNumber(statRecords, [
      "winRate",
      "win_rate",
      "winPercent",
    ]),
    rankedRank: firstString(progress, [
      "rank",
      "rankName",
      "rankedRank",
      "currentRank",
    ]),
    rankedDivision: firstString(progress, [
      "division",
      "rankDivision",
      "rankedDivision",
      "currentDivision",
    ]),
    level: firstNumber([profile, stats, progress], ["level", "currentLevel"]),
  };
}

function normalizeReplay(value: unknown, matchId: string): ApiFortniteReplay {
  const root = asRecord(unwrapData(value)) ?? {};
  const replay = nestedRecord(root, ["replay", "match", "summary"]) ?? root;
  const players = firstArray(replay, ["players", "participants", "members"]);
  return {
    matchId: firstString(replay, ["matchId", "id", "replayId"]) ?? matchId,
    mode: firstString(replay, ["mode", "gameMode", "playlist"]),
    map: firstString(replay, ["map", "mapName", "location"]),
    startedAt: firstString(replay, ["startedAt", "startTime", "date"]),
    durationSeconds: firstNumber([replay], [
      "durationSeconds",
      "duration",
      "gameLength",
    ]),
    playerCount:
      firstNumber([replay], ["playerCount", "playersCount", "totalPlayers"]) ??
      (players.length > 0 ? players.length : null),
    eliminations: firstNumber([replay], [
      "eliminations",
      "totalEliminations",
      "kills",
    ]),
    placement: firstNumber([replay], ["placement", "place", "rank"]),
  };
}

function normalizeEvent(value: unknown, index: number): ApiFortniteEvent | null {
  const event = asRecord(value);
  if (!event) {
    return null;
  }
  const name = firstString(event, ["name", "title", "displayName"]);
  if (name === null) {
    return null;
  }
  return {
    id: firstString(event, ["id", "eventId", "key"]) ?? `event-${index + 1}`,
    name,
    status: firstString(event, ["status", "state"]),
    mode: firstString(event, ["mode", "gameMode", "playlist"]),
    startsAt: firstString(event, ["startsAt", "startTime", "beginTime"]),
    endsAt: firstString(event, ["endsAt", "endTime", "finishTime"]),
    playerCount: firstNumber([event], ["playerCount", "players", "totalPlayers"]),
  };
}

function normalizeLeaderboardEntry(
  value: unknown,
): ApiFortniteLeaderboardEntry | null {
  const entry = asRecord(value);
  if (!entry) {
    return null;
  }
  const player = nestedRecord(entry, ["player", "account", "profile"]);
  const record = player ? { ...entry, ...player } : entry;
  return {
    rank: firstNumber([record], ["rank", "position", "placement"]),
    displayName: firstString(record, [
      "displayName",
      "name",
      "playerName",
      "accountName",
    ]),
    points: firstNumber([record], ["points", "score", "totalPoints"]),
    wins: firstNumber([record], ["wins", "victories"]),
  };
}

function stringFromUrl(value: unknown): string | null {
  if (typeof value === "string") {
    return value.trim() || null;
  }
  const record = asRecord(value);
  return record ? firstString(record, ["url", "uri", "href", "src"]) : null;
}

function validateGltfUrl(value: unknown): string | null {
  const candidate = stringFromUrl(value);
  if (!candidate) {
    return null;
  }
  try {
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    const allowedHost =
      host === "api-fortnite.com" || host.endsWith(".api-fortnite.com");
    const extension = url.pathname.toLowerCase().match(/\.(gltf|glb)$/)?.[1];
    if (
      url.protocol !== "https:" ||
      !allowedHost ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      url.port.length > 0 ||
      !extension
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function normalizeShopModel(
  value: unknown,
  index: number,
): ApiFortniteShopModel | null {
  const item = asRecord(value);
  if (!item) {
    return null;
  }
  const product = nestedRecord(item, ["item", "product", "offer"]) ?? item;
  const model =
    nestedRecord(product, ["model", "model3d", "gltf", "asset", "modelAsset"]) ??
    product;
  const name = firstString(product, ["name", "displayName", "title"]);
  if (!name) {
    return null;
  }
  const rawUrl =
    model.gltfUrl ??
    model.glbUrl ??
    model.modelUrl ??
    model.assetUrl ??
    model.url ??
    model.file;
  const assetUrl = validateGltfUrl(rawUrl);
  const declaredFormat = firstString(model, ["format", "fileType", "extension"]);
  const contentType = firstString(model, ["contentType", "mimeType", "mime"]);
  const formatHint = `${declaredFormat ?? ""} ${contentType ?? ""} ${assetUrl ?? ""}`.toLowerCase();
  const format: ApiFortniteShopModel["format"] = formatHint.includes("glb")
    ? "GLB"
    : formatHint.includes("gltf")
      ? "GLTF"
      : "UNKNOWN";
  const hasModelReference = rawUrl !== undefined && rawUrl !== null;
  return {
    id:
      firstString(product, ["id", "itemId", "offerId", "key"]) ??
      `shop-model-${index + 1}`,
    name,
    itemType: firstString(product, ["itemType", "type", "category"]),
    rarity: firstString(product, ["rarity", "tier"]),
    setName:
      firstString(product, ["setName"]) ??
      firstString(nestedRecord(product, ["set", "series"]) ?? {}, [
        "name",
        "value",
      ]),
    format,
    assetUrl,
    assetUrlStatus: assetUrl
      ? "AVAILABLE"
      : hasModelReference
        ? "INVALID_URL"
        : "NO_MODEL",
    contentType,
    fileSizeBytes: firstNumber([model], [
      "fileSizeBytes",
      "sizeBytes",
      "contentLength",
    ]),
    version: firstString(model, ["version", "revision"]),
  };
}

function normalizeReplayWaypoint(value: unknown): ApiFortniteReplayTrack["waypoints"][number] | null {
  const point = asRecord(value);
  if (!point) {
    return null;
  }
  const position = nestedRecord(point, ["position", "location", "coordinates"]);
  const x = numberValue(position?.x) ?? numberValue(point.x);
  const y = numberValue(position?.y) ?? numberValue(point.y);
  if (x === null || y === null) {
    return null;
  }
  const timestamp =
    firstString(point, ["at", "timestamp", "time", "recordedAt"]) ??
    (numberValue(point.timestamp) === null
      ? null
      : String(numberValue(point.timestamp)));
  return {
    x,
    y,
    z: numberValue(position?.z) ?? numberValue(point.z),
    at: timestamp,
    eventType: firstString(point, ["eventType", "type", "kind"]),
  };
}

function normalizeReplayTrack(
  value: unknown,
  index: number,
): ApiFortniteReplayTrack | null {
  const track = asRecord(value);
  if (!track) {
    return null;
  }
  const player = nestedRecord(track, ["player", "profile", "account"]);
  const pointRows = firstArray(track, [
    "waypoints",
    "points",
    "path",
    "positions",
    "track",
  ]).slice(0, 2000);
  const waypoints = pointRows
    .map(normalizeReplayWaypoint)
    .filter(
      (
        point,
      ): point is ApiFortniteReplayTrack["waypoints"][number] => point !== null,
    );
  if (waypoints.length === 0) {
    return null;
  }
  return {
    playerId:
      firstString(track, ["playerId", "accountId", "id"]) ??
      firstString(player ?? {}, ["id", "accountId"]),
    displayName:
      firstString(track, ["displayName", "playerName", "name"]) ??
      firstString(player ?? {}, ["displayName", "name"]),
    waypoints,
  };
}

function normalizeReplayEvent(
  value: unknown,
  eventType: string,
): ApiFortniteReplayEvent | null {
  const event = asRecord(value);
  if (!event) {
    return null;
  }
  const location = nestedRecord(event, ["location", "position", "coordinates"]);
  const timestamp =
    firstString(event, ["at", "timestamp", "time", "occurredAt"]) ??
    (numberValue(event.timestamp) === null
      ? null
      : String(numberValue(event.timestamp)));
  return {
    eventType:
      firstString(event, ["eventType", "type", "kind"]) ?? eventType,
    at: timestamp,
    x: numberValue(location?.x) ?? numberValue(event.x),
    y: numberValue(location?.y) ?? numberValue(event.y),
    actor:
      firstString(event, ["actor", "killer", "player", "playerName"]) ??
      firstString(nestedRecord(event, ["actor", "player"]) ?? {}, [
        "name",
        "displayName",
      ]),
    target:
      firstString(event, ["target", "victim", "eliminatedPlayer"]) ??
      firstString(nestedRecord(event, ["target", "victim"]) ?? {}, [
        "name",
        "displayName",
      ]),
    item: firstString(event, ["item", "itemName", "weapon", "loot"]),
  };
}

function normalizeStormZone(value: unknown): ApiFortniteStormZone | null {
  const zone = asRecord(value);
  if (!zone) {
    return null;
  }
  const center = nestedRecord(zone, ["center", "location", "coordinates"]);
  return {
    phase: firstNumber([zone], ["phase", "phaseNumber", "index"]),
    at:
      firstString(zone, ["at", "timestamp", "time", "startsAt"]) ??
      (numberValue(zone.timestamp) === null
        ? null
        : String(numberValue(zone.timestamp))),
    centerX: numberValue(center?.x) ?? numberValue(zone.centerX) ?? numberValue(zone.x),
    centerY: numberValue(center?.y) ?? numberValue(zone.centerY) ?? numberValue(zone.y),
    radius: firstNumber([zone, center ?? {}], ["radius", "size"]),
  };
}

function normalizeStudioEntry(
  value: unknown,
  index: number,
): ApiFortniteStudioEntry | null {
  const entry = asRecord(value);
  if (!entry) {
    return null;
  }
  const name = firstString(entry, ["name", "title", "displayName", "label"]);
  if (!name) {
    return null;
  }
  return {
    id: firstString(entry, ["id", "key", "slug", "packageId"]) ?? `entry-${index + 1}`,
    name,
    category: firstString(entry, ["category", "type", "kind"]),
    description: firstString(entry, ["description", "summary"]),
    status: firstString(entry, ["status", "state"]),
    version: firstString(entry, ["version", "revision", "engineVersion"]),
    updatedAt: firstString(entry, ["updatedAt", "updated", "modifiedAt"]),
  };
}

function addQuery(url: URL, values: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(values)) {
    const normalized = value?.trim();
    if (normalized) {
      url.searchParams.set(key, normalized.slice(0, 100));
    }
  }
}

@Injectable()
export class ApiFortniteConnector {
  private readonly apiKey: string | undefined;

  constructor(configService: ConfigService) {
    const configuredKey =
      configService.get<string>("API_FORTNITE_KEY")?.trim() ||
      configService.get<string>("FORTNITE_API_KEY")?.trim();
    this.apiKey = configuredKey || undefined;
  }

  isConfigured(): boolean {
    return this.apiKey !== undefined;
  }

  async fetchMap(mode?: string): Promise<ApiFortniteMapData> {
    const url = new URL("/api/v1/map", API_BASE_URL);
    addQuery(url, { mode });
    const payload = unwrapData(await this.request(url));
    const data = asRecord(payload) ?? {};
    const map = nestedRecord(data, ["map", "currentMap"]) ?? data;
    const images = nestedRecord(map, ["images", "image"]) ?? {};
    const dimensions =
      nestedRecord(images, ["dimensions", "blank", "pois"]) ?? images;
    const poiRows = findArray(map, [
      "pois",
      "pointsOfInterest",
      "locations",
      "namedLocations",
    ]);
    if (poiRows === null) {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source returned no POI list.",
      );
    }
    const pois = normalizeList(poiRows, normalizePoi, "POI");
    const requestedMode = firstString(map, ["mode", "gameMode"]) ?? mode;
    const width =
      numberValue(dimensions.width) ??
      numberValue(dimensions.imageWidth) ??
      numberValue(map.imageWidth);
    const height =
      numberValue(dimensions.height) ??
      numberValue(dimensions.imageHeight) ??
      numberValue(map.imageHeight);
    return {
      mode: requestedMode ?? null,
      worldBounds: normalizeBounds(
        map.worldBounds ?? map.bounds ?? data.worldBounds,
      ),
      imageDimensions:
        width !== null || height !== null ? { width, height } : null,
      pois,
    };
  }

  async fetchWeapons(filters: ApiFortniteWeaponFilters): Promise<ApiFortniteWeapon[]> {
    const url = new URL("/api/v2/weapons", API_BASE_URL);
    url.searchParams.set("version", "current");
    addQuery(url, {
      type: filters.type,
      rarity: filters.rarity,
      search: filters.search,
    });
    return normalizeList(requireRows(await this.request(url), [
      "weapons",
      "items",
      "results",
    ]), normalizeWeapon, "weapon");
  }

  async fetchShop(filters: ApiFortniteShopFilters): Promise<ApiFortniteShopOffer[]> {
    const url = new URL("/api/v1/shop", API_BASE_URL);
    addQuery(url, {
      type: filters.type,
      rarity: filters.rarity,
      section: filters.section,
      search: filters.search,
      lang: filters.lang,
    });
    return normalizeList(requireRows(await this.request(url), [
      "offers",
      "entries",
      "items",
      "catalogEntries",
      "featured",
      "daily",
    ]), normalizeShopOffer, "shop offer");
  }

  async fetchBattlePass(lang?: string): Promise<ApiFortniteBattlePass> {
    const url = new URL("/api/v1/shop/battlepass", API_BASE_URL);
    addQuery(url, { lang });
    const root = asRecord(unwrapData(await this.request(url))) ?? {};
    const battlePass = nestedRecord(root, [
      "battlePass",
      "battlepass",
      "pass",
    ]) ?? root;
    const rows = findArray(battlePass, [
      "items",
      "tiers",
      "rewards",
      "entries",
      "levels",
    ]);
    if (rows === null) {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source returned an unsupported Battle Pass shape.",
      );
    }
    return {
      season: firstString(battlePass, ["season", "seasonName", "chapterSeason"]),
      title: firstString(battlePass, ["name", "title", "displayName"]),
      items: normalizeList(rows, normalizeCosmetic, "Battle Pass item"),
    };
  }

  async fetchCosmetics(search?: string): Promise<ApiFortniteCosmetic[]> {
    const url = new URL("/api/v2/cosmetics/all", API_BASE_URL);
    addQuery(url, { search });
    return normalizeList(requireRows(await this.request(url), [
      "cosmetics",
      "items",
      "results",
    ]), normalizeCosmetic, "cosmetic");
  }

  async fetchCosmetic(id: string): Promise<ApiFortniteCosmetic | null> {
    const url = new URL(
      `/api/v2/cosmetics/${encodeURIComponent(id)}`,
      API_BASE_URL,
    );
    const payload = unwrapData(await this.request(url));
    const root = asRecord(payload);
    const value = root ? nestedRecord(root, ["cosmetic", "item"]) ?? root : null;
    if (!value) {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source returned an unsupported cosmetic shape.",
      );
    }
    const cosmetic = normalizeCosmetic(value, 0);
    if (!cosmetic) {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source returned an unsupported cosmetic shape.",
      );
    }
    return cosmetic;
  }

  async fetchPlayerStats(
    lookup: ApiFortnitePlayerLookup,
  ): Promise<ApiFortnitePlayerStats | null> {
    const statsUrl = lookup.accountId
      ? new URL(
          `/api/v2/stats/${encodeURIComponent(lookup.accountId)}`,
          API_BASE_URL,
        )
      : new URL("/api/v1/profile/stats", API_BASE_URL);
    addQuery(statsUrl, {
      displayName: lookup.displayName,
      timeWindow: lookup.displayName ? "season" : undefined,
    });
    const stats = await this.request(statsUrl);
    const progressUrl = new URL("/api/v1/profile/progress", API_BASE_URL);
    addQuery(progressUrl, {
      displayName: lookup.displayName,
      accountId: lookup.accountId,
    });
    let progress: unknown = null;
    try {
      progress = await this.request(progressUrl);
    } catch (error: unknown) {
      if (!(error instanceof ApiFortniteUpstreamError)) {
        throw error;
      }
    }
    const normalized = normalizePlayerStats(stats, lookup, progress);
    const hasStats = [
      normalized.wins,
      normalized.kills,
      normalized.matches,
      normalized.kd,
      normalized.winRate,
      normalized.rankedRank,
      normalized.rankedDivision,
      normalized.level,
    ].some((value) => value !== null);
    return hasStats ? normalized : null;
  }

  async fetchReplay(matchId: string): Promise<ApiFortniteReplay> {
    const url = new URL(
      `/api/v1/replays/${encodeURIComponent(matchId)}`,
      API_BASE_URL,
    );
    return normalizeReplay(await this.request(url), matchId);
  }

  async fetchShop3dModels(): Promise<ApiFortniteShopModel[]> {
    const payload = await this.request(
      new URL("/api/v1/shop/3d", API_BASE_URL),
    );
    return normalizeList(
      requireRows(payload, ["models", "items", "offers", "products", "entries"]),
      normalizeShopModel,
      "3D shop model",
    );
  }

  async fetchReplayTracks(matchId: string): Promise<ApiFortniteReplayTracksData> {
    const url = new URL(
      `/api/v1/replays/${encodeURIComponent(matchId)}/tracks`,
      API_BASE_URL,
    );
    const root = asRecord(unwrapData(await this.request(url))) ?? {};
    const replay = nestedRecord(root, ["replay", "match", "trackData"]) ?? root;
    const trackRows = findArray(replay, [
      "tracks",
      "playerTracks",
      "movementTracks",
      "players",
    ]);
    const stormRows = findArray(replay, ["stormZones", "storm", "zones"]);
    const eliminationRows = findArray(replay, [
      "eliminations",
      "eliminationEvents",
      "kills",
    ]);
    const lootRows = findArray(replay, ["lootEvents", "loot", "pickups"]);
    if (
      trackRows === null &&
      stormRows === null &&
      eliminationRows === null &&
      lootRows === null
    ) {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source returned an unsupported replay-track shape.",
      );
    }

    return {
      matchId:
        firstString(replay, ["matchId", "id", "replayId"]) ?? matchId,
      tracks: normalizeList(
        (trackRows ?? []).slice(0, 100),
        normalizeReplayTrack,
        "replay track",
      ),
      stormZones: (stormRows ?? [])
        .slice(0, 100)
        .map(normalizeStormZone)
        .filter((zone): zone is ApiFortniteStormZone => zone !== null),
      eliminations: (eliminationRows ?? [])
        .slice(0, 500)
        .map((event) => normalizeReplayEvent(event, "ELIMINATION"))
        .filter((event): event is ApiFortniteReplayEvent => event !== null),
      lootEvents: (lootRows ?? [])
        .slice(0, 500)
        .map((event) => normalizeReplayEvent(event, "LOOT"))
        .filter((event): event is ApiFortniteReplayEvent => event !== null),
    };
  }

  fetchMarshalTools(): Promise<ApiFortniteStudioEntry[]> {
    return this.fetchStudioEntries("/api/v1/marshal", [
      "tools",
      "marshal",
      "items",
      "results",
    ]);
  }

  fetchUefnAssets(): Promise<ApiFortniteStudioEntry[]> {
    return this.fetchStudioEntries("/api/v1/uefn/assets", [
      "assets",
      "items",
      "results",
    ]);
  }

  fetchUiPackages(): Promise<ApiFortniteStudioEntry[]> {
    return this.fetchStudioEntries("/api/v1/ui/packages", [
      "packages",
      "items",
      "results",
    ]);
  }

  private async fetchStudioEntries(
    path: string,
    keys: readonly string[],
  ): Promise<ApiFortniteStudioEntry[]> {
    const payload = await this.request(new URL(path, API_BASE_URL));
    return normalizeList(
      requireRows(payload, keys),
      normalizeStudioEntry,
      "studio tool",
    );
  }

  async fetchEvents(eventId?: string): Promise<ApiFortniteEventsData> {
    const eventsPayload = await this.request(
      new URL("/api/v1/events/global", API_BASE_URL),
    );
    const events = normalizeList(requireRows(eventsPayload, [
      "events",
      "tournaments",
      "results",
    ]), normalizeEvent, "event");

    if (!eventId?.trim()) {
      return {
        events,
        selectedEventId: null,
        leaderboardStatus: "NOT_REQUESTED",
        leaderboard: [],
      };
    }

    try {
      const leaderboardUrl = new URL(
        `/api/v1/events/${encodeURIComponent(eventId.trim())}/leaderboard`,
        API_BASE_URL,
      );
      const leaderboard = normalizeList(requireRows(await this.request(leaderboardUrl), [
        "leaderboard",
        "entries",
        "results",
        "players",
      ]), normalizeLeaderboardEntry, "leaderboard");
      return {
        events,
        selectedEventId: eventId.trim(),
        leaderboardStatus: "LIVE",
        leaderboard,
      };
    } catch (error: unknown) {
      if (!(error instanceof ApiFortniteUpstreamError)) {
        throw error;
      }
      return {
        events,
        selectedEventId: eventId.trim(),
        leaderboardStatus:
          error instanceof ApiFortniteUpstreamError && error.tierLocked
            ? "TIER_LOCKED"
            : "UNAVAILABLE",
        leaderboard: [],
      };
    }
  }

  private async request(url: URL): Promise<unknown> {
    const apiKey = this.apiKey;
    if (!apiKey) {
      throw new ApiFortniteUpstreamError(null, "API key is not configured.");
    }

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          accept: "application/json",
          "x-api-key": apiKey,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        cache: "no-store",
      });
    } catch {
      throw new ApiFortniteUpstreamError(
        null,
        "The Fortnite live source could not be reached.",
      );
    }
    if (!response.ok) {
      throw new ApiFortniteUpstreamError(
        response.status,
        "The Fortnite live source rejected or could not fulfill the request.",
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ApiFortniteUpstreamError(
        response.status,
        "The Fortnite live source returned invalid JSON.",
      );
    }
    const record = asRecord(payload);
    const errorRecord = record ? asRecord(record.error) : null;
    const errorCode = firstString(errorRecord ?? {}, ["code", "status"]);
    const hasError =
      (record !== null && "error" in record && record.error !== null) ||
      record?.success === false ||
      (typeof record?.status === "string" &&
        record.status.toLowerCase() === "error");
    if (
      errorCode?.toLowerCase().includes("tier") ||
      errorCode?.toLowerCase().includes("subscription")
    ) {
      throw new ApiFortniteUpstreamError(403, "The endpoint is not in this tier.");
    }
    if (hasError) {
      throw new ApiFortniteUpstreamError(
        response.status,
        "The Fortnite live source returned an error payload.",
      );
    }
    return payload;
  }
}
