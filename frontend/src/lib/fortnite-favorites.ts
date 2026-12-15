const STORAGE_KEY = "warxhub.fn-weapon-favorites.v1";
const CHANGE_EVENT = "warxhub:fn-weapon-favorites-updated";

function readRaw(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  } catch {
    return [];
  }
}

export function getWeaponFavorites(): string[] {
  return readRaw();
}

export function isWeaponFavorite(id: string): boolean {
  return readRaw().includes(id);
}

export function toggleWeaponFavorite(id: string): void {
  if (typeof window === "undefined") return;
  const current = readRaw();
  const next = current.includes(id)
    ? current.filter((value) => value !== id)
    : [...current, id];
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* storage unavailable: favorites stay session-only */
  }
}

export function subscribeToWeaponFavorites(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
