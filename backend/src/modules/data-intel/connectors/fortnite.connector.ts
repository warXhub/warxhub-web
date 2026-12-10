import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  GameDataConnector,
  GameDataSourceConfiguration,
} from "./game-data-connector";
import type {
  FortniteBrNews,
  FortniteLiveSnapshot,
  FortniteLocalizedText,
  FortniteMapImages,
  FortnitePlaylist,
  FortnitePlaylistMode,
  FortnitePoi,
  FortniteSyncRecord,
} from "../../fortnite/fortnite.types";
import { FORTNITE_SOURCE_METADATA } from "../../fortnite/fortnite.types";

const MAP_ENDPOINT = "https://fortnite-api.com/v1/map";
const NEWS_ENDPOINT = "https://fortnite-api.com/v2/news/br";
const PLAYLISTS_ENDPOINT = "https://fortnite-api.com/v1/playlists";
const FETCH_TIMEOUT_MS = 6_000;
const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
const FETCH_INTERVAL_MINUTES = 60;
// The public catalog retains historical defaults, so publish a compact current slice.
const MAX_ACTIVE_PLAYLISTS = 24;

interface JsonRecord {
  [key: string]: unknown;
}

type ParsedFortniteNews = FortniteBrNews;

interface ParsedFortnitePlaylist extends FortnitePlaylist {
  addedAt: number;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= maxLength ? trimmed : null;
}

function isFiniteCoordinate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Math.abs(value) <= 1_000_000
  );
}

function trustedMapImageUrl(value: unknown): string | null {
  const candidate = nonEmptyString(value, 2_048);
  if (candidate === null) {
    return null;
  }

  try {
    const url = new URL(candidate);
    const hostname = url.hostname.toLocaleLowerCase("en-US");
    const isAllowedHost =
      hostname === "fortnite-api.com" ||
      hostname.endsWith(".fortnite-api.com") ||
      hostname === "fortniteapi.io" ||
      hostname.endsWith(".fortniteapi.io");
    if (
      url.protocol !== "https:" ||
      !isAllowedHost ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      url.port.length > 0
    ) {
      return null;
    }

    return candidate;
  } catch {
    return null;
  }
}

function parseMapImages(data: JsonRecord): FortniteMapImages | null {
  if (!isRecord(data.images)) {
    return null;
  }

  const images: FortniteMapImages = {
    blank: trustedMapImageUrl(data.images.blank),
    pois: trustedMapImageUrl(data.images.pois),
  };
  return images.blank === null && images.pois === null ? null : images;
}

function parseDate(value: unknown, fallback: unknown): string {
  const sourceDate = nonEmptyString(value, 80) ?? nonEmptyString(fallback, 80);
  if (sourceDate === null) {
    throw new Error("Fortnite BR news is missing its publication date.");
  }
  const date = new Date(sourceDate);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Fortnite BR news contains an invalid publication date.");
  }
  return date.toISOString();
}

function toApiData(payload: unknown, endpointLabel: string): JsonRecord {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    throw new Error(`${endpointLabel} returned an invalid JSON envelope.`);
  }
  if (payload.status !== 200) {
    throw new Error(
      `${endpointLabel} returned API status ${String(payload.status)}.`,
    );
  }
  return payload.data;
}

function toApiList(payload: unknown, endpointLabel: string): unknown[] {
  if (!isRecord(payload) || !Array.isArray(payload.data)) {
    throw new Error(`${endpointLabel} returned an invalid JSON envelope.`);
  }
  if (payload.status !== 200) {
    throw new Error(
      `${endpointLabel} returned API status ${String(payload.status)}.`,
    );
  }
  return payload.data;
}

function parsePois(
  data: JsonRecord,
  language: "de" | "en",
): Map<string, FortnitePoi> {
  if (!Array.isArray(data.pois)) {
    throw new Error(`Fortnite map (${language}) has no POI list.`);
  }

  const pois = new Map<string, FortnitePoi>();
  for (const [index, rawPoi] of data.pois.entries()) {
    if (!isRecord(rawPoi)) {
      throw new Error(`Fortnite map (${language}) POI ${index} is invalid.`);
    }

    const name = nonEmptyString(rawPoi.name, 160);
    if (name === null) {
      continue;
    }

    const id = nonEmptyString(rawPoi.id, 200);
    if (id === null || !isRecord(rawPoi.location)) {
      throw new Error(`Fortnite map (${language}) POI ${index} is incomplete.`);
    }
    if (
      !isFiniteCoordinate(rawPoi.location.x) ||
      !isFiniteCoordinate(rawPoi.location.y)
    ) {
      throw new Error(`Fortnite map (${language}) POI ${id} has invalid coordinates.`);
    }

    pois.set(id, {
      id,
      name: { de: language === "de" ? name : "", en: language === "en" ? name : "" },
      location: {
        x: rawPoi.location.x,
        y: rawPoi.location.y,
      },
    });
  }

  if (pois.size === 0) {
    throw new Error(`Fortnite map (${language}) has no named POIs.`);
  }
  return pois;
}

function parseNews(
  data: JsonRecord,
  language: "de" | "en",
): Map<string, ParsedFortniteNews> {
  if (!Array.isArray(data.motds)) {
    throw new Error(`Fortnite BR news (${language}) has no news list.`);
  }

  const news = new Map<string, ParsedFortniteNews>();
  for (const [index, rawNews] of data.motds.entries()) {
    if (!isRecord(rawNews)) {
      throw new Error(`Fortnite BR news (${language}) item ${index} is invalid.`);
    }
    if (rawNews.hidden === true) {
      continue;
    }

    const title = nonEmptyString(rawNews.title, 300);
    const body = nonEmptyString(rawNews.body, 10_000);
    if (title === "-" && body === "-") {
      continue;
    }

    const id = nonEmptyString(rawNews.id, 200);
    if (id === null || title === null || body === null) {
      throw new Error(`Fortnite BR news (${language}) item ${index} is incomplete.`);
    }

    const mergeKey =
      typeof rawNews.sortingPriority === "number" &&
      Number.isSafeInteger(rawNews.sortingPriority)
        ? `priority:${rawNews.sortingPriority}`
        : `id:${id}`;
    if (news.has(mergeKey)) {
      throw new Error(`Fortnite BR news (${language}) has duplicate entries.`);
    }

    news.set(mergeKey, {
      id,
      title: { de: language === "de" ? title : "", en: language === "en" ? title : "" },
      body: { de: language === "de" ? body : "", en: language === "en" ? body : "" },
      date: parseDate(rawNews.date, data.date),
    });
  }

  if (news.size === 0) {
    throw new Error(`Fortnite BR news (${language}) has no current messages.`);
  }
  return news;
}

function getPlaylistModes(
  rawPlaylist: JsonRecord,
  id: string,
  name: string,
): FortnitePlaylistMode[] {
  const tags = Array.isArray(rawPlaylist.gameplayTags)
    ? rawPlaylist.gameplayTags.filter(
        (tag): tag is string => typeof tag === "string",
      )
    : [];
  const identityText = [
    id,
    name,
    typeof rawPlaylist.subName === "string" ? rawPlaylist.subName : "",
    typeof rawPlaylist.ratingType === "string" ? rawPlaylist.ratingType : "",
    ...tags,
  ]
    .join(" ")
    .toLocaleLowerCase("en-US");
  const gameType =
    typeof rawPlaylist.gameType === "string"
      ? rawPlaylist.gameType.toLocaleLowerCase("en-US")
      : "";
  const ratingType =
    typeof rawPlaylist.ratingType === "string"
      ? rawPlaylist.ratingType.toLocaleLowerCase("en-US")
      : "";
  const zeroBuild =
    /zero[\s_-]*build|nobuild/.test(identityText) ||
    gameType.includes("::zerobuild") ||
    /^nobuild(?:-|$)/.test(ratingType) ||
    tags.some((tag) => /athena\.playlist\.nobuildbr(?:\.|$)/i.test(tag));
  const ranked =
    /\branked\b/.test(identityText) ||
    /^ranked-/.test(ratingType) ||
    tags.some((tag) => /athena\.playlist\.ranked(?:\.|$)/i.test(tag));
  const battleRoyale =
    zeroBuild ||
    gameType.includes("::br") ||
    /battle[\s_-]*royale/.test(identityText) ||
    /^ranked-br(?:-|$)/.test(ratingType) ||
    tags.some((tag) => /athena\.playlist\.br(?:\.|$)/i.test(tag));

  const modes: FortnitePlaylistMode[] = [];
  if (battleRoyale) {
    modes.push("BATTLE_ROYALE");
  }
  if (zeroBuild) {
    modes.push("ZERO_BUILD");
  }
  if (ranked) {
    modes.push("RANKED");
  }
  return modes;
}

function parsePlaylists(
  rows: readonly unknown[],
  language: "de" | "en",
): Map<string, ParsedFortnitePlaylist> {
  const playlists = new Map<string, ParsedFortnitePlaylist>();
  for (const rawPlaylist of rows) {
    if (!isRecord(rawPlaylist) || rawPlaylist.isDefault !== true) {
      continue;
    }

    const id = nonEmptyString(rawPlaylist.id, 200);
    const name = nonEmptyString(rawPlaylist.name, 160);
    const description = nonEmptyString(rawPlaylist.description, 1000);
    const maxPlayers = rawPlaylist.maxPlayers;
    if (
      id === null ||
      name === null ||
      description === null ||
      typeof maxPlayers !== "number" ||
      !Number.isSafeInteger(maxPlayers) ||
      maxPlayers < 1 ||
      maxPlayers > 200
    ) {
      continue;
    }

    const modes = getPlaylistModes(rawPlaylist, id, name);
    if (modes.length === 0) {
      continue;
    }
    if (playlists.has(id)) {
      throw new Error(`Fortnite playlists (${language}) contain duplicate IDs.`);
    }

    playlists.set(id, {
      id,
      name: { de: language === "de" ? name : "", en: language === "en" ? name : "" },
      description: {
        de: language === "de" ? description : "",
        en: language === "en" ? description : "",
      },
      maxPlayers,
      modes,
      addedAt:
        typeof rawPlaylist.added === "string" &&
        !Number.isNaN(Date.parse(rawPlaylist.added))
          ? Date.parse(rawPlaylist.added)
          : 0,
    });
  }

  if (playlists.size === 0) {
    throw new Error(
      `Fortnite playlists (${language}) contain no valid active BR playlists.`,
    );
  }
  return playlists;
}

function mergeLocalizedText(
  german: FortniteLocalizedText,
  english: FortniteLocalizedText,
): FortniteLocalizedText {
  return {
    de: german.de || english.en,
    en: english.en || german.de,
  };
}

function mergePois(
  german: Map<string, FortnitePoi>,
  english: Map<string, FortnitePoi>,
): FortnitePoi[] {
  const ids = new Set([...german.keys(), ...english.keys()]);
  return [...ids].map((id) => {
    const de = german.get(id);
    const en = english.get(id);
    const base = de ?? en;
    if (!base) {
      throw new Error(`Fortnite map POI ${id} could not be merged.`);
    }
    return {
      id,
      name: mergeLocalizedText(
        de?.name ?? { de: "", en: "" },
        en?.name ?? { de: "", en: "" },
      ),
      location: base.location,
    };
  });
}

function mergeMapImages(
  primary: FortniteMapImages | null,
  fallback: FortniteMapImages | null,
): FortniteMapImages | null {
  const images: FortniteMapImages = {
    blank: primary?.blank ?? fallback?.blank ?? null,
    pois: primary?.pois ?? fallback?.pois ?? null,
  };
  return images.blank === null && images.pois === null ? null : images;
}

function mergeNews(
  german: Map<string, ParsedFortniteNews>,
  english: Map<string, ParsedFortniteNews>,
): FortniteBrNews[] {
  const mergeKeys = new Set([...german.keys(), ...english.keys()]);
  return [...mergeKeys].map((mergeKey) => {
    const de = german.get(mergeKey);
    const en = english.get(mergeKey);
    const base = de ?? en;
    if (!base) {
      throw new Error(`Fortnite BR news item ${mergeKey} could not be merged.`);
    }
    return {
      id: de?.id ?? en?.id ?? base.id,
      title: mergeLocalizedText(
        de?.title ?? { de: "", en: "" },
        en?.title ?? { de: "", en: "" },
      ),
      body: mergeLocalizedText(
        de?.body ?? { de: "", en: "" },
        en?.body ?? { de: "", en: "" },
      ),
      date: base.date,
    };
  });
}

function mergePlaylists(
  german: Map<string, ParsedFortnitePlaylist>,
  english: Map<string, ParsedFortnitePlaylist>,
): FortnitePlaylist[] {
  const ids = new Set([...german.keys(), ...english.keys()]);
  const uniquePlaylists = new Map<string, ParsedFortnitePlaylist>();
  for (const id of ids) {
    const de = german.get(id);
    const en = english.get(id);
    const base = de ?? en;
    if (!base) {
      throw new Error(`Fortnite playlist ${id} could not be merged.`);
    }
    const playlist: ParsedFortnitePlaylist = {
      id,
      name: mergeLocalizedText(
        de?.name ?? { de: "", en: "" },
        en?.name ?? { de: "", en: "" },
      ),
      description: mergeLocalizedText(
        de?.description ?? { de: "", en: "" },
        en?.description ?? { de: "", en: "" },
      ),
      maxPlayers: base.maxPlayers,
      modes: base.modes,
      addedAt: Math.max(de?.addedAt ?? 0, en?.addedAt ?? 0),
    };
    const signature = [
      playlist.name.en.toLocaleLowerCase("en-US"),
      playlist.maxPlayers,
      [...playlist.modes].sort().join(","),
    ].join(":");
    const existing = uniquePlaylists.get(signature);
    if (!existing || playlist.addedAt > existing.addedAt) {
      uniquePlaylists.set(signature, playlist);
    }
  }

  return [...uniquePlaylists.values()]
    .sort((left, right) => right.addedAt - left.addedAt)
    .slice(0, MAX_ACTIVE_PLAYLISTS)
    .map(({ addedAt: _addedAt, ...playlist }) => playlist);
}

@Injectable()
export class FortniteConnector implements GameDataConnector {
  readonly gameSlug = "fortnite" as const;

  constructor(private readonly configService: ConfigService) {}

  getSourceConfiguration(): GameDataSourceConfiguration {
    const mapUrl =
      this.configService.get<string>("INTEL_SOURCE_FORTNITE_MAP_URL")?.trim() ||
      MAP_ENDPOINT;
    return {
      gameSlug: "fortnite",
      sourceSlug: "fortnite-api-public-json",
      sourceName: FORTNITE_SOURCE_METADATA.sourceName,
      url: mapUrl,
      rightsSourceId: "fortnite_api_com",
      licenseType: FORTNITE_SOURCE_METADATA.licenseType,
      commercialUseAllowed:
        FORTNITE_SOURCE_METADATA.commercialUseAllowed,
      licenseReviewed: FORTNITE_SOURCE_METADATA.licenseReviewed,
      fetchIntervalMinutes: FETCH_INTERVAL_MINUTES,
    };
  }

  async fetchRecords(): Promise<readonly unknown[]> {
    const result = await this.fetchLiveData();
    return result.records;
  }

  async fetchLiveData(): Promise<{
    snapshot: FortniteLiveSnapshot;
    records: readonly FortniteSyncRecord[];
  }> {
    const [mapDe, mapEn, newsDe, newsEn, playlistsDe, playlistsEn] =
      await Promise.all([
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_MAP_URL",
        MAP_ENDPOINT,
        "de",
        "Fortnite map (de)",
      ),
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_MAP_URL",
        MAP_ENDPOINT,
        "en",
        "Fortnite map (en)",
      ),
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_NEWS_URL",
        NEWS_ENDPOINT,
        "de",
        "Fortnite BR news (de)",
      ),
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_NEWS_URL",
        NEWS_ENDPOINT,
        "en",
        "Fortnite BR news (en)",
      ),
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_PLAYLISTS_URL",
        PLAYLISTS_ENDPOINT,
        "de",
        "Fortnite playlists (de)",
      ),
      this.fetchEndpoint(
        "INTEL_SOURCE_FORTNITE_PLAYLISTS_URL",
        PLAYLISTS_ENDPOINT,
        "en",
        "Fortnite playlists (en)",
      ),
    ]);

    const mapDataDe = toApiData(mapDe, "Fortnite map (de)");
    const mapDataEn = toApiData(mapEn, "Fortnite map (en)");
    const pois = mergePois(
      parsePois(mapDataDe, "de"),
      parsePois(mapDataEn, "en"),
    );
    const mapImages = mergeMapImages(
      parseMapImages(mapDataDe),
      parseMapImages(mapDataEn),
    );
    const news = mergeNews(
      parseNews(toApiData(newsDe, "Fortnite BR news (de)"), "de"),
      parseNews(toApiData(newsEn, "Fortnite BR news (en)"), "en"),
    );
    const playlists = mergePlaylists(
      parsePlaylists(
        toApiList(playlistsDe, "Fortnite playlists (de)"),
        "de",
      ),
      parsePlaylists(
        toApiList(playlistsEn, "Fortnite playlists (en)"),
        "en",
      ),
    );

    const snapshot: FortniteLiveSnapshot = {
      mapImages,
      pois,
      news,
      playlists,
    };
    const records: FortniteSyncRecord[] = [
      ...pois.map((poi) => ({
        kind: "MAP_POI" as const,
        entityType: "PATCH_NOTE" as const,
        externalId: `map:${poi.id}`,
        name: poi.name.de,
        names: poi.name,
        location: poi.location,
      })),
      ...news.map((item) => ({
        kind: "BR_NEWS" as const,
        entityType: "PATCH_NOTE" as const,
        externalId: `news:${item.id}`,
        name: item.title.de,
        title: item.title,
        body: item.body,
        date: item.date,
      })),
      ...playlists.map((playlist) => ({
        kind: "PLAYLIST" as const,
        entityType: "PATCH_NOTE" as const,
        externalId: `playlist:${playlist.id}`,
        name: playlist.name.de,
        playlistName: playlist.name,
        playlistDescription: playlist.description,
        maxPlayers: playlist.maxPlayers,
        modes: playlist.modes,
      })),
    ];

    return { snapshot, records };
  }

  private async fetchEndpoint(
    envKey: string,
    defaultEndpoint: string,
    language: "de" | "en",
    label: string,
  ): Promise<unknown> {
    const configuredUrl = this.configService.get<string>(envKey)?.trim();
    const url = new URL(configuredUrl || defaultEndpoint);
    const localHttp =
      url.protocol === "http:" &&
      (url.hostname === "localhost" ||
        url.hostname === "127.0.0.1" ||
        url.hostname === "[::1]");
    if (url.protocol !== "https:" && !localHttp) {
      throw new Error(`${envKey} must use HTTPS (HTTP is allowed only for localhost).`);
    }
    url.searchParams.set("language", language);

    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`${label} returned HTTP ${response.status}.`);
    }

    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > MAX_RESPONSE_BYTES) {
      throw new Error(`${label} response exceeds the 4 MB limit.`);
    }
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) {
      throw new Error(`${label} response exceeds the 4 MB limit.`);
    }
    try {
      return JSON.parse(text) as unknown;
    } catch (error: unknown) {
      throw new Error(`${label} returned invalid JSON.`, { cause: error });
    }
  }
}
