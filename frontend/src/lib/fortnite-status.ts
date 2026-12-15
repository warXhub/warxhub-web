/**
 * Unified availability model for the homepage.
 * Every status must be derived from a real data state (API result, rights gate
 * or local storage) — never hardcoded inside a component.
 */
export type FortniteAvailability =
  | "AVAILABLE"
  | "LOCAL_ONLY"
  | "RIGHTS_LOCKED"
  | "AUTH_REQUIRED"
  | "UNAVAILABLE";

export const AVAILABILITY_I18N: Record<FortniteAvailability, string> = {
  AVAILABLE: "available",
  LOCAL_ONLY: "localOnly",
  RIGHTS_LOCKED: "rightsLocked",
  AUTH_REQUIRED: "authRequired",
  UNAVAILABLE: "unavailable",
};

/**
 * Derives availability from a live API response.
 * - data present + LIVE  -> AVAILABLE
 * - LIVE but empty       -> UNAVAILABLE (source reachable, no content)
 * - any non-live status  -> RIGHTS_LOCKED (rights/registry gate)
 */
export function availabilityFromLive(
  status: string | null | undefined,
  hasData: boolean,
): FortniteAvailability {
  if (!status) return "UNAVAILABLE";
  if (status === "LIVE") return hasData ? "AVAILABLE" : "UNAVAILABLE";
  if (status === "NOT_CONFIGURED") return "UNAVAILABLE";
  return "RIGHTS_LOCKED";
}

/** Community endpoints: 5xx/network errors mean the service is unavailable. */
export function availabilityFromCommunity(
  status: number | null,
  count: number,
): FortniteAvailability {
  if (status === null || status >= 500) return "UNAVAILABLE";
  if (status === 401 || status === 403) return "AUTH_REQUIRED";
  return count > 0 ? "AVAILABLE" : "AVAILABLE";
}

/** Local-only features (loadouts, share codes) never depend on the server. */
export function localAvailability(count: number): FortniteAvailability {
  return count > 0 ? "LOCAL_ONLY" : "LOCAL_ONLY";
}
