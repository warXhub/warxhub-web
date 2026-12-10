export type GameMetaSlug = "bf6" | "apex" | "fortnite";

export interface GameMetaPlaceholder {
  gameSlug: GameMetaSlug;
  status: "IN_DEVELOPMENT";
  dataStatus: "NO_EDITORIALLY_APPROVED_DATA";
  items: readonly [];
}

export function createGameMetaPlaceholder(
  gameSlug: GameMetaSlug,
): GameMetaPlaceholder {
  return {
    gameSlug,
    status: "IN_DEVELOPMENT",
    dataStatus: "NO_EDITORIALLY_APPROVED_DATA",
    items: [],
  };
}
