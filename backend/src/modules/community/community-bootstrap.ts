/**
 * One-time admin bootstrap rules.
 *
 * Deliberately NOT exposed over HTTP: the only way to promote an account is a
 * server-side CLI run with database credentials. This prevents any public role
 * assignment path and keeps the operation auditable.
 */
export const ADMIN_BOOTSTRAP_EXIT = {
  ok: 0,
  adminExists: 2,
  profileMissing: 3,
  notConfigured: 4,
  failed: 5,
} as const;

/** Bootstrap is only allowed while the instance has zero admins. */
export function canBootstrapAdmin(adminCount: number): boolean {
  return Number.isFinite(adminCount) && adminCount <= 0;
}

export function normalizeBootstrapEmail(value: string | undefined): string | null {
  const email = (value ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) return null;
  return email;
}
