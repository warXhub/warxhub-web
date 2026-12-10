import {
  isShareBuildPayload,
  type BuildMode,
  type MetaAttachment,
} from "@/lib/api";

const STORAGE_KEY = "warxhub.guest-builds.v1";
const CHANGE_EVENT = "warxhub:guest-builds-updated";
const STORAGE_ERROR_PREFIX = "\u0000storage-error:";
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface GuestBuild {
  client_build_id: string;
  weaponSlug: string;
  mode: BuildMode;
  title: string;
  shareCode: string;
  attachments: MetaAttachment[];
  savedAt: string;
}

export interface GuestBuildInput {
  weaponSlug: string;
  mode: BuildMode;
  title: string;
  shareCode: string;
  attachments: MetaAttachment[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isGuestBuild(value: unknown): value is GuestBuild {
  return (
    isRecord(value) &&
    typeof value.client_build_id === "string" &&
    UUID_V4_PATTERN.test(value.client_build_id) &&
    typeof value.shareCode === "string" &&
    typeof value.savedAt === "string" &&
    Number.isFinite(Date.parse(value.savedAt)) &&
    isShareBuildPayload(value)
  );
}

function requireBrowserStorage(): Storage {
  if (typeof window === "undefined") {
    throw new Error("Guest builds can only be accessed in a browser.");
  }

  return window.localStorage;
}

export function subscribeToGuestBuilds(onChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function getGuestBuildsSnapshot(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return `${STORAGE_ERROR_PREFIX}${message}`;
  }
}

export function getServerGuestBuildsSnapshot(): string {
  return "";
}

function createUuidV4(): string {
  const cryptoProvider = window.crypto;
  if (!cryptoProvider?.getRandomValues) {
    throw new Error("A secure random generator is unavailable.");
  }

  const bytes = cryptoProvider.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export function parseGuestBuildsSnapshot(snapshot: string): GuestBuild[] {
  if (snapshot.startsWith(STORAGE_ERROR_PREFIX)) {
    throw new Error(snapshot.slice(STORAGE_ERROR_PREFIX.length));
  }

  if (snapshot.length === 0) {
    return [];
  }

  const parsed: unknown = JSON.parse(snapshot);
  if (!Array.isArray(parsed) || !parsed.every(isGuestBuild)) {
    throw new Error("Saved guest builds contain invalid data.");
  }

  return parsed;
}

export function getGuestBuilds(): GuestBuild[] {
  requireBrowserStorage();
  return parseGuestBuildsSnapshot(getGuestBuildsSnapshot());
}

export function findGuestBuild(
  weaponSlug: string,
  mode: BuildMode,
): GuestBuild | undefined {
  return getGuestBuilds().find(
    (build) => build.weaponSlug === weaponSlug && build.mode === mode,
  );
}

export function saveGuestBuild(input: GuestBuildInput): GuestBuild {
  const storage = requireBrowserStorage();
  const builds = getGuestBuilds();
  const existingIndex = builds.findIndex(
    (build) =>
      build.weaponSlug === input.weaponSlug && build.mode === input.mode,
  );
  const existingBuild =
    existingIndex >= 0 ? builds[existingIndex] : undefined;
  const savedBuild: GuestBuild = {
    ...input,
    client_build_id: existingBuild?.client_build_id ?? createUuidV4(),
    savedAt: new Date().toISOString(),
  };

  if (existingIndex >= 0) {
    builds[existingIndex] = savedBuild;
  } else {
    builds.unshift(savedBuild);
  }

  storage.setItem(STORAGE_KEY, JSON.stringify(builds));
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return savedBuild;
}

export function removeGuestBuild(clientBuildId: string): GuestBuild[] {
  const storage = requireBrowserStorage();
  const remainingBuilds = getGuestBuilds().filter(
    (build) => build.client_build_id !== clientBuildId,
  );
  storage.setItem(STORAGE_KEY, JSON.stringify(remainingBuilds));
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return remainingBuilds;
}
