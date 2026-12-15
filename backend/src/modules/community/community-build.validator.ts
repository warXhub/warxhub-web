export type CommunityRole = "user" | "admin";
export type ModerationStatus = "VISIBLE" | "HIDDEN" | "REMOVED";
export type CommunityMode = "battleRoyale" | "zeroBuild";
export type CommunityPlaystyle = "aggressive" | "balanced" | "defensive" | "support";
export type ReportReason = "SPAM" | "ABUSE" | "COPYRIGHT" | "OTHER";

export const COMMUNITY_MODES: readonly CommunityMode[] = ["battleRoyale", "zeroBuild"];
export const COMMUNITY_PLAYSTYLES: readonly CommunityPlaystyle[] = [
  "aggressive",
  "balanced",
  "defensive",
  "support",
];
export const REPORT_REASONS: readonly ReportReason[] = [
  "SPAM",
  "ABUSE",
  "COPYRIGHT",
  "OTHER",
];

export const HANDLE_PATTERN = /^[a-z0-9_]{3,24}$/;
export const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[A-Za-z]{2,24}$/;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const WEAPON_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,120}$/;

export interface CommunityBuildSlot {
  slot: number;
  weaponId: string | null;
  label: string;
}

export interface CommunityBuildInput {
  title: string;
  description: string;
  mode: CommunityMode;
  playstyle: CommunityPlaystyle;
  slots: CommunityBuildSlot[];
  shareCode: string;
}

export type CommunityBuildError =
  | "TITLE_REQUIRED"
  | "TITLE_TOO_SHORT"
  | "TITLE_TOO_LONG"
  | "DESCRIPTION_TOO_LONG"
  | "INVALID_MODE"
  | "INVALID_PLAYSTYLE"
  | "NO_SLOTS"
  | "TOO_MANY_SLOTS"
  | "INVALID_SLOT"
  | "DUPLICATE_SLOT"
  | "DUPLICATE_WEAPON"
  | "EMPTY_LOADOUT"
  | "SLOT_LABEL_TOO_LONG"
  | "INVALID_WEAPON_ID"
  | "SHARE_CODE_INVALID";

export type CommunityValidation =
  | { ok: true; value: CommunityBuildInput }
  | { ok: false; errors: CommunityBuildError[] };

const SLOT_INDICES: readonly number[] = [1, 2, 3, 4, 5];
const SHARE_CODE_PREFIX = "FNL1.";
const SHARE_CODE_MAX = 2048;

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/**
 * Server-side validation for community builds. The client payload is never
 * trusted: the share code must be structurally valid and every slot is
 * re-validated independently of the code contents (tamper protection).
 */
export function validateCommunityBuild(raw: CommunityBuildInput): CommunityValidation {
  const errors: CommunityBuildError[] = [];
  const title = clean(raw.title);
  const description = clean(raw.description);
  const shareCode = clean(raw.shareCode);

  if (title.length === 0) errors.push("TITLE_REQUIRED");
  else if (title.length < 3) errors.push("TITLE_TOO_SHORT");
  else if (title.length > 60) errors.push("TITLE_TOO_LONG");
  if (description.length > 280) errors.push("DESCRIPTION_TOO_LONG");
  if (!COMMUNITY_MODES.includes(raw.mode)) errors.push("INVALID_MODE");
  if (!COMMUNITY_PLAYSTYLES.includes(raw.playstyle)) errors.push("INVALID_PLAYSTYLE");

  if (shareCode.length === 0 || shareCode.length > SHARE_CODE_MAX) {
    errors.push("SHARE_CODE_INVALID");
  } else if (!shareCode.startsWith(SHARE_CODE_PREFIX)) {
    errors.push("SHARE_CODE_INVALID");
  } else if (!/^[A-Za-z0-9_-]+$/.test(shareCode.slice(SHARE_CODE_PREFIX.length))) {
    errors.push("SHARE_CODE_INVALID");
  }

  const slots = Array.isArray(raw.slots) ? raw.slots : [];
  if (slots.length === 0) errors.push("NO_SLOTS");
  else if (slots.length > SLOT_INDICES.length) errors.push("TOO_MANY_SLOTS");

  const seenSlots = new Set<number>();
  const seenWeapons = new Set<string>();
  const cleaned: CommunityBuildSlot[] = [];
  for (const slot of slots) {
    if (typeof slot?.slot !== "number" || !SLOT_INDICES.includes(slot.slot)) {
      errors.push("INVALID_SLOT");
      continue;
    }
    if (seenSlots.has(slot.slot)) {
      errors.push("DUPLICATE_SLOT");
      continue;
    }
    seenSlots.add(slot.slot);

    const weaponId = slot.weaponId ? clean(slot.weaponId) : null;
    const label = clean(slot.label);
    if (weaponId) {
      if (!WEAPON_ID_PATTERN.test(weaponId)) errors.push("INVALID_WEAPON_ID");
      if (seenWeapons.has(weaponId)) {
        errors.push("DUPLICATE_WEAPON");
        continue;
      }
      seenWeapons.add(weaponId);
    }
    if (label.length > 40) errors.push("SLOT_LABEL_TOO_LONG");
    if (weaponId || label.length > 0) cleaned.push({ slot: slot.slot, weaponId, label });
  }
  if (cleaned.length === 0 && errors.length === 0) errors.push("EMPTY_LOADOUT");

  if (errors.length > 0) {
    return { ok: false, errors: Array.from(new Set(errors)) };
  }
  return {
    ok: true,
    value: {
      title,
      description,
      mode: raw.mode,
      playstyle: raw.playstyle,
      slots: cleaned.sort((a, b) => a.slot - b.slot),
      shareCode,
    },
  };
}

export function toSlotsFromLoadout(
  slots: Array<{ slot: number; weaponId: string | null; label: string }>,
): CommunityBuildSlot[] {
  return slots.map((slot) => ({
    slot: slot.slot,
    weaponId: slot.weaponId,
    label: slot.label,
  }));
}
