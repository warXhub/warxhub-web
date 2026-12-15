import {
  createLoadout,
  decodeShareCode,
  deleteLoadout,
  duplicateLoadout,
  encodeShareCode,
  isFortniteLoadout,
  toggleFavorite,
  updateLoadout,
  validateLoadoutInput,
  type FortniteLoadout,
  type FortniteLoadoutInput,
} from "./fortnite-loadout-model";

const STORAGE_KEY = "warxhub.fn-loadouts.v1";
const CHANGE_EVENT = "warxhub:fn-loadouts-updated";

function requireStorage(): Storage {
  if (typeof window === "undefined") {
    throw new Error("Loadouts can only be stored in a browser.");
  }
  return window.localStorage;
}

function createId(): string {
  const cryptoProvider = typeof window !== "undefined" ? window.crypto : undefined;
  if (cryptoProvider?.randomUUID) {
    return cryptoProvider.randomUUID();
  }
  if (cryptoProvider?.getRandomValues) {
    const bytes = cryptoProvider.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error("A secure random generator is unavailable.");
}

export function subscribeToLoadouts(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function getLoadoutsSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function getServerLoadoutsSnapshot(): string {
  return "";
}

export function parseLoadoutsSnapshot(snapshot: string): FortniteLoadout[] {
  if (!snapshot) return [];
  const parsed: unknown = JSON.parse(snapshot);
  if (!Array.isArray(parsed) || !parsed.every(isFortniteLoadout)) {
    throw new Error("Saved loadouts contain invalid data.");
  }
  return parsed;
}

function persist(loadouts: FortniteLoadout[]): void {
  requireStorage().setItem(STORAGE_KEY, JSON.stringify(loadouts));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getLoadouts(): FortniteLoadout[] {
  return parseLoadoutsSnapshot(getLoadoutsSnapshot());
}

export type SaveLoadoutResult =
  | { ok: true; loadout: FortniteLoadout }
  | { ok: false; errors: string[] };

export function saveLoadout(
  input: FortniteLoadoutInput,
  existingId?: string,
): SaveLoadoutResult {
  const validation = validateLoadoutInput(input);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }
  const loadouts = getLoadouts();
  const now = new Date().toISOString();
  const existing = existingId
    ? loadouts.find((loadout) => loadout.id === existingId)
    : undefined;

  const saved = existing
    ? updateLoadout(existing, validation.value, now)
    : createLoadout(validation.value, { id: createId(), now });

  persist(
    existing
      ? loadouts.map((loadout) => (loadout.id === saved.id ? saved : loadout))
      : [saved, ...loadouts],
  );
  return { ok: true, loadout: saved };
}

export function removeLoadout(id: string): void {
  persist(deleteLoadout(getLoadouts(), id));
}

export function duplicateLocalLoadout(id: string): FortniteLoadout | null {
  const loadouts = getLoadouts();
  const source = loadouts.find((loadout) => loadout.id === id);
  if (!source) return null;
  const copy = duplicateLoadout(source, {
    id: createId(),
    now: new Date().toISOString(),
  });
  persist([copy, ...loadouts]);
  return copy;
}

export function favoriteLocalLoadout(id: string): void {
  persist(toggleFavorite(getLoadouts(), id, new Date().toISOString()));
}

export function importShareCode(code: string): FortniteLoadout | null {
  const input = decodeShareCode(code);
  if (!input) return null;
  const result = saveLoadout(input);
  return result.ok ? result.loadout : null;
}

export function buildShareUrl(loadout: FortniteLoadout, locale: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/${locale}/fortnite/builds/${encodeShareCode(loadout)}`;
}
