export type GameStatus =
  | "ACTIVE"
  | "IN_DEVELOPMENT"
  | "PLANNED"
  | "DISABLED";

export interface GameCapabilities {
  hasLoadouts: boolean;
  hasMaps: boolean;
  hasPatchRadar: boolean;
  hasLegends: boolean;
}

export interface RegisteredGame {
  id: string;
  slug: string;
  name: string;
  schemaName: string;
  status: GameStatus;
  capabilities: GameCapabilities;
  sortOrder: number;
}

export const REGISTERED_GAMES_FALLBACK = [
  {
    id: "00000000-0000-4000-8000-000000000104",
    slug: "fortnite",
    name: "Fortnite",
    schemaName: "game_fortnite",
    status: "IN_DEVELOPMENT",
    capabilities: {
      hasLoadouts: true,
      hasMaps: true,
      hasPatchRadar: true,
      hasLegends: false,
    },
    sortOrder: 1,
  },
  {
    id: "00000000-0000-4000-8000-000000000101",
    slug: "warzone",
    name: "Call of Duty: Warzone",
    schemaName: "game_cod",
    status: "ACTIVE",
    capabilities: {
      hasLoadouts: true,
      hasMaps: true,
      hasPatchRadar: true,
      hasLegends: false,
    },
    sortOrder: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    slug: "bf6",
    name: "Battlefield 6",
    schemaName: "game_bf",
    status: "IN_DEVELOPMENT",
    capabilities: {
      hasLoadouts: true,
      hasMaps: true,
      hasPatchRadar: true,
      hasLegends: false,
    },
    sortOrder: 3,
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    slug: "apex",
    name: "Apex Legends",
    schemaName: "game_apex",
    status: "IN_DEVELOPMENT",
    capabilities: {
      hasLoadouts: true,
      hasMaps: true,
      hasPatchRadar: true,
      hasLegends: true,
    },
    sortOrder: 4,
  },
] as const satisfies readonly RegisteredGame[];
