/**
 * Pure, DOM-free Fortnite loadout domain model.
 * Shared by the browser storage adapter and the backend test harness.
 */

export type FortniteMode = "battleRoyale" | "zeroBuild";
export type FortnitePlaystyle = "aggressive" | "balanced" | "defensive" | "support";
export type FortniteSlotIndex = 1 | 2 | 3 | 4 | 5;

export const FORTNITE_MODES: readonly FortniteMode[] = ["battleRoyale", "zeroBuild"];
export const FORTNITE_PLAYSTYLES: readonly FortnitePlaystyle[] = [
  "aggressive",
  "balanced",
  "defensive",
  "support",
];
/** Battle Royale and Zero Build both use five inventory slots. */
export const FORTNITE_SLOT_INDICES: readonly FortniteSlotIndex[] = [1, 2, 3, 4, 5];

export const LOADOUT_NAME_MIN = 3;
export const LOADOUT_NAME_MAX = 60;
export const LOADOUT_DESCRIPTION_MAX = 280;
export const LOADOUT_SLOT_LABEL_MAX = 40;
export const LOADOUT_AUTHOR_MAX = 40;
export const SHARE_CODE_MAX_LENGTH = 2048;
const SHARE_CODE_PREFIX = "FNL1.";

export interface FortniteLoadoutSlot {
  slot: FortniteSlotIndex;
  /** Verified catalog weapon id, when the catalog is available. */
  weaponId: string | null;
  /** Free user label (used when no catalog weapon is selected). */
  label: string;
}

export interface FortniteLoadout {
  id: string;
  name: string;
  description: string;
  mode: FortniteMode;
  playstyle: FortnitePlaystyle;
  slots: FortniteLoadoutSlot[];
  favorite: boolean;
  author: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FortniteLoadoutInput {
  name: string;
  description: string;
  mode: FortniteMode;
  playstyle: FortnitePlaystyle;
  slots: FortniteLoadoutSlot[];
  author: string | null;
}

export type LoadoutValidationError =
  | "NAME_REQUIRED"
  | "NAME_TOO_SHORT"
  | "NAME_TOO_LONG"
  | "DESCRIPTION_TOO_LONG"
  | "AUTHOR_TOO_LONG"
  | "INVALID_MODE"
  | "INVALID_PLAYSTYLE"
  | "NO_SLOTS"
  | "TOO_MANY_SLOTS"
  | "INVALID_SLOT"
  | "DUPLICATE_SLOT"
  | "EMPTY_LOADOUT"
  | "DUPLICATE_WEAPON"
  | "SLOT_LABEL_TOO_LONG";

export type ValidationResult =
  | { ok: true; value: FortniteLoadoutInput }
  | { ok: false; errors: LoadoutValidationError[] };

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function validateLoadoutInput(raw: FortniteLoadoutInput): ValidationResult {
  const errors: LoadoutValidationError[] = [];
  const name = normalizeText(raw.name ?? "");
  const description = normalizeText(raw.description ?? "");
  const author = raw.author ? normalizeText(raw.author) : null;

  if (name.length === 0) {
    errors.push("NAME_REQUIRED");
  } else if (name.length < LOADOUT_NAME_MIN) {
    errors.push("NAME_TOO_SHORT");
  } else if (name.length > LOADOUT_NAME_MAX) {
    errors.push("NAME_TOO_LONG");
  }
  if (description.length > LOADOUT_DESCRIPTION_MAX) {
    errors.push("DESCRIPTION_TOO_LONG");
  }
  if (author && author.length > LOADOUT_AUTHOR_MAX) {
    errors.push("AUTHOR_TOO_LONG");
  }
  if (!FORTNITE_MODES.includes(raw.mode)) {
    errors.push("INVALID_MODE");
  }
  if (!FORTNITE_PLAYSTYLES.includes(raw.playstyle)) {
    errors.push("INVALID_PLAYSTYLE");
  }

  const slots = Array.isArray(raw.slots) ? raw.slots : [];
  if (slots.length === 0) {
    errors.push("NO_SLOTS");
  } else if (slots.length > FORTNITE_SLOT_INDICES.length) {
    errors.push("TOO_MANY_SLOTS");
  }

  const seenSlots = new Set<number>();
  const seenWeapons = new Set<string>();
  const cleanedSlots: FortniteLoadoutSlot[] = [];
  for (const slot of slots) {
    if (!FORTNITE_SLOT_INDICES.includes(slot.slot)) {
      errors.push("INVALID_SLOT");
      continue;
    }
    if (seenSlots.has(slot.slot)) {
      errors.push("DUPLICATE_SLOT");
      continue;
    }
    seenSlots.add(slot.slot);

    const weaponId = slot.weaponId ? normalizeText(slot.weaponId) : null;
    const label = normalizeText(slot.label ?? "");
    if (weaponId) {
      if (seenWeapons.has(weaponId)) {
        errors.push("DUPLICATE_WEAPON");
        continue;
      }
      seenWeapons.add(weaponId);
    }
    if (label.length > LOADOUT_SLOT_LABEL_MAX) {
      errors.push("SLOT_LABEL_TOO_LONG");
    }
    if (weaponId || label.length > 0) {
      cleanedSlots.push({ slot: slot.slot, weaponId, label });
    }
  }

  if (cleanedSlots.length === 0) {
    errors.push("EMPTY_LOADOUT");
  }

  if (errors.length > 0) {
    return { ok: false, errors: Array.from(new Set(errors)) };
  }

  return {
    ok: true,
    value: {
      name,
      description,
      mode: raw.mode,
      playstyle: raw.playstyle,
      slots: cleanedSlots.sort((a, b) => a.slot - b.slot),
      author: author && author.length > 0 ? author : null,
    },
  };
}


export function createLoadout(
  input: FortniteLoadoutInput,
  options: { id: string; now: string },
): FortniteLoadout {
  return {
    ...input,
    id: options.id,
    favorite: false,
    createdAt: options.now,
    updatedAt: options.now,
  };
}

export function updateLoadout(
  existing: FortniteLoadout,
  input: FortniteLoadoutInput,
  now: string,
): FortniteLoadout {
  return {
    ...existing,
    ...input,
    id: existing.id,
    favorite: existing.favorite,
    createdAt: existing.createdAt,
    updatedAt: now,
  };
}

export function deleteLoadout(
  loadouts: FortniteLoadout[],
  id: string,
): FortniteLoadout[] {
  return loadouts.filter((loadout) => loadout.id !== id);
}

export function duplicateLoadout(
  loadout: FortniteLoadout,
  options: { id: string; now: string; name?: string },
): FortniteLoadout {
  const copyName = normalizeText(options.name ?? `${loadout.name} (Kopie)`);
  return {
    ...loadout,
    id: options.id,
    name: copyName.slice(0, LOADOUT_NAME_MAX),
    favorite: false,
    createdAt: options.now,
    updatedAt: options.now,
    slots: loadout.slots.map((slot) => ({ ...slot })),
  };
}

export function toggleFavorite(
  loadouts: FortniteLoadout[],
  id: string,
  now: string,
): FortniteLoadout[] {
  return loadouts.map((loadout) =>
    loadout.id === id
      ? { ...loadout, favorite: !loadout.favorite, updatedAt: now }
      : loadout,
  );
}

export type LoadoutSort = "updatedDesc" | "createdDesc" | "nameAsc" | "favoriteFirst";

export interface LoadoutFilter {
  query?: string;
  mode?: FortniteMode | "all";
  playstyle?: FortnitePlaystyle | "all";
  favoritesOnly?: boolean;
  weaponId?: string | null;
}

export function filterLoadouts(
  loadouts: FortniteLoadout[],
  filter: LoadoutFilter,
): FortniteLoadout[] {
  const needle = normalizeText(filter.query ?? "").toLowerCase();
  return loadouts.filter((loadout) => {
    if (filter.mode && filter.mode !== "all" && loadout.mode !== filter.mode) {
      return false;
    }
    if (
      filter.playstyle &&
      filter.playstyle !== "all" &&
      loadout.playstyle !== filter.playstyle
    ) {
      return false;
    }
    if (filter.favoritesOnly && !loadout.favorite) {
      return false;
    }
    if (filter.weaponId) {
      const hasWeapon = loadout.slots.some(
        (slot) => slot.weaponId === filter.weaponId,
      );
      if (!hasWeapon) return false;
    }
    if (!needle) return true;
    const haystack = `${loadout.name} ${loadout.description} ${loadout.author ?? ""} ${loadout.slots
      .map((slot) => slot.label)
      .join(" ")}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function sortLoadouts(
  loadouts: FortniteLoadout[],
  sort: LoadoutSort,
): FortniteLoadout[] {
  const copy = [...loadouts];
  switch (sort) {
    case "createdDesc":
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case "nameAsc":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "favoriteFirst":
      return copy.sort(
        (a, b) =>
          Number(b.favorite) - Number(a.favorite) ||
          b.updatedAt.localeCompare(a.updatedAt),
      );
    case "updatedDesc":
    default:
      return copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

const BASE64URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function utf8Encode(value: string): number[] {
  const bytes: number[] = [];
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return bytes;
}

function utf8Decode(bytes: number[]): string {
  let result = "";
  for (let index = 0; index < bytes.length; ) {
    const byte = bytes[index];
    if (byte < 0x80) {
      result += String.fromCharCode(byte);
      index += 1;
    } else if (byte < 0xe0) {
      result += String.fromCharCode(((byte & 0x1f) << 6) | (bytes[index + 1] & 0x3f));
      index += 2;
    } else if (byte < 0xf0) {
      result += String.fromCharCode(
        ((byte & 0x0f) << 12) | ((bytes[index + 1] & 0x3f) << 6) | (bytes[index + 2] & 0x3f),
      );
      index += 3;
    } else {
      const code =
        ((byte & 0x07) << 18) |
        ((bytes[index + 1] & 0x3f) << 12) |
        ((bytes[index + 2] & 0x3f) << 6) |
        (bytes[index + 3] & 0x3f);
      result += String.fromCodePoint(code);
      index += 4;
    }
  }
  return result;
}

function toBase64Url(bytes: number[]): string {
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const chunk = bytes.slice(index, index + 3);
    const combined =
      ((chunk[0] ?? 0) << 16) | ((chunk[1] ?? 0) << 8) | (chunk[2] ?? 0);
    output += BASE64URL_ALPHABET[(combined >> 18) & 0x3f];
    output += BASE64URL_ALPHABET[(combined >> 12) & 0x3f];
    output += chunk.length > 1 ? BASE64URL_ALPHABET[(combined >> 6) & 0x3f] : "";
    output += chunk.length > 2 ? BASE64URL_ALPHABET[combined & 0x3f] : "";
  }
  return output;
}

function fromBase64Url(value: string): number[] | null {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of value) {
    const index = BASE64URL_ALPHABET.indexOf(char);
    if (index < 0) return null;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return bytes;
}

interface SharePayload {
  v: 1;
  n: string;
  d: string;
  m: FortniteMode;
  p: FortnitePlaystyle;
  a: string | null;
  c: string;
  s: Array<[number, string | null, string]>;
}

export function encodeShareCode(loadout: FortniteLoadout): string {
  const payload: SharePayload = {
    v: 1,
    n: loadout.name,
    d: loadout.description,
    m: loadout.mode,
    p: loadout.playstyle,
    a: loadout.author,
    c: loadout.createdAt,
    s: loadout.slots.map((slot) => [slot.slot, slot.weaponId, slot.label]),
  };
  return `${SHARE_CODE_PREFIX}${toBase64Url(utf8Encode(JSON.stringify(payload)))}`;
}

export function decodeShareCode(code: string): FortniteLoadoutInput | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith(SHARE_CODE_PREFIX)) return null;
  if (trimmed.length > SHARE_CODE_MAX_LENGTH) return null;
  const bytes = fromBase64Url(trimmed.slice(SHARE_CODE_PREFIX.length));
  if (!bytes) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(utf8Decode(bytes));
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const payload = parsed as Partial<SharePayload>;
  if (payload.v !== 1 || !Array.isArray(payload.s)) return null;

  const slots: FortniteLoadoutSlot[] = payload.s.flatMap((entry) => {
    if (!Array.isArray(entry)) return [];
    const [slot, weaponId, label] = entry;
    if (typeof slot !== "number") return [];
    return [
      {
        slot: slot as FortniteSlotIndex,
        weaponId: typeof weaponId === "string" ? weaponId : null,
        label: typeof label === "string" ? label : "",
      },
    ];
  });

  const candidate: FortniteLoadoutInput = {
    name: typeof payload.n === "string" ? payload.n : "",
    description: typeof payload.d === "string" ? payload.d : "",
    mode: payload.m as FortniteMode,
    playstyle: payload.p as FortnitePlaystyle,
    author: typeof payload.a === "string" ? payload.a : null,
    slots,
  };

  const result = validateLoadoutInput(candidate);
  return result.ok ? result.value : null;
}

export function isFortniteLoadout(value: unknown): value is FortniteLoadout {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<FortniteLoadout>;
  if (
    typeof candidate.id !== "string" ||
    candidate.id.length === 0 ||
    typeof candidate.name !== "string" ||
    typeof candidate.description !== "string" ||
    typeof candidate.favorite !== "boolean" ||
    typeof candidate.createdAt !== "string" ||
    typeof candidate.updatedAt !== "string" ||
    !Array.isArray(candidate.slots)
  ) {
    return false;
  }
  if (!Number.isFinite(Date.parse(candidate.createdAt))) return false;
  if (!Number.isFinite(Date.parse(candidate.updatedAt))) return false;
  const result = validateLoadoutInput({
    name: candidate.name,
    description: candidate.description,
    mode: candidate.mode as FortniteMode,
    playstyle: candidate.playstyle as FortnitePlaystyle,
    author: candidate.author ?? null,
    slots: candidate.slots,
  });
  return result.ok;
}

