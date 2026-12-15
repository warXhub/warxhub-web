export interface FortniteLocalizedText {
  de: string;
  en: string;
}

export interface FortnitePoi {
  id: string;
  name: FortniteLocalizedText;
  location: {
    x: number;
    y: number;
  };
}

export interface FortniteBrNews {
  id: string;
  title: FortniteLocalizedText;
  body: FortniteLocalizedText;
  date: string;
}

export type FortnitePlaylistMode =
  | "BATTLE_ROYALE"
  | "ZERO_BUILD"
  | "RANKED";

export interface FortnitePlaylist {
  id: string;
  name: FortniteLocalizedText;
  description: FortniteLocalizedText;
  maxPlayers: number;
  modes: FortnitePlaylistMode[];
}

export interface FortniteMapImages {
  blank: string | null;
  pois: string | null;
}

export interface FortniteLiveSnapshot {
  mapImages: FortniteMapImages | null;
  pois: readonly FortnitePoi[];
  news: readonly FortniteBrNews[];
  playlists: readonly FortnitePlaylist[];
}

export interface FortniteMetaCache {
  mode: "LIVE_TTL" | "PERSISTED";
  cachedAt: string | null;
  expiresAt: string | null;
}

export interface FortniteSourceMetadata {
  sourceName: "Fortnite-API (Public JSON)";
  licenseType: "Public API Metadata";
  commercialUseAllowed: boolean;
  licenseReviewed: boolean;
}

export interface FortniteMetaResponse extends FortniteLiveSnapshot {
  gameSlug: "fortnite";
  status: "LIVE" | "IN_DEVELOPMENT";
  lastSyncedAt: string | null;
  source: FortniteSourceMetadata;
  cache: FortniteMetaCache;
}

interface FortniteSyncRecordBase {
  entityType: "PATCH_NOTE";
  externalId: string;
  name: string;
}

export type FortniteSyncRecord =
  | (FortniteSyncRecordBase & {
      kind: "MAP_POI";
      names: FortniteLocalizedText;
      location: {
        x: number;
        y: number;
      };
    })
  | (FortniteSyncRecordBase & {
      kind: "BR_NEWS";
      title: FortniteLocalizedText;
      body: FortniteLocalizedText;
      date: string;
    })
  | (FortniteSyncRecordBase & {
      kind: "PLAYLIST";
      playlistName: FortniteLocalizedText;
      playlistDescription: FortniteLocalizedText;
      maxPlayers: number;
      modes: FortnitePlaylistMode[];
    });

export type FortniteStatsMode = "solo" | "duo" | "squad";

export interface FortnitePlayerStatsLine {
  wins: number;
  winRate: number;
  kd: number;
  matches: number;
  kills: number;
}

export interface FortnitePlayerStatsResponse {
  accountName: string;
  level: number | null;
  overall: FortnitePlayerStatsLine;
  modes: Partial<Record<FortniteStatsMode, FortnitePlayerStatsLine>>;
}

export const FORTNITE_SOURCE_METADATA: FortniteSourceMetadata = {
  sourceName: "Fortnite-API (Public JSON)",
  licenseType: "Public API Metadata",
  commercialUseAllowed: true,
  licenseReviewed: true,
};
