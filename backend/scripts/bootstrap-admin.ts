import { Pool } from "pg";
import {
  ADMIN_BOOTSTRAP_EXIT,
  canBootstrapAdmin,
  normalizeBootstrapEmail,
} from "../src/modules/community/community-bootstrap";

/**
 * Manual, one-time admin bootstrap.
 *
 * Usage (server-side only, never via HTTP):
 *   BOOTSTRAP_ADMIN_EMAIL=you@example.com DATABASE_URL=... \
 *     node --require ts-node/register backend/scripts/bootstrap-admin.ts
 *
 * The target profile must already exist (registered through the normal flow).
 * Aborts when an admin already exists, so it cannot be reused to escalate.
 */
async function main(): Promise<number> {
  const connectionString = process.env.DATABASE_URL?.trim();
  const email = normalizeBootstrapEmail(process.env.BOOTSTRAP_ADMIN_EMAIL);
  if (!connectionString) {
    console.error("DATABASE_URL is not configured.");
    return ADMIN_BOOTSTRAP_EXIT.notConfigured;
  }
  if (!email) {
    console.error("BOOTSTRAP_ADMIN_EMAIL is missing or invalid.");
    return ADMIN_BOOTSTRAP_EXIT.notConfigured;
  }

  const pool = new Pool({ connectionString });
  try {
    const adminCount = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM community_profiles WHERE role = 'admin' AND deleted_at IS NULL",
    );
    if (!canBootstrapAdmin(Number(adminCount.rows[0]?.count ?? 0))) {
      console.error("An admin already exists. Bootstrap is permanently closed.");
      return ADMIN_BOOTSTRAP_EXIT.adminExists;
    }

    const promoted = await pool.query<{ handle: string }>(
      `UPDATE community_profiles
       SET role = 'admin', updated_at = now()
       WHERE lower(email) = lower($1) AND deleted_at IS NULL
       RETURNING handle`,
      [email],
    );
    if (promoted.rowCount !== 1) {
      console.error("No matching active profile. Register the account first.");
      return ADMIN_BOOTSTRAP_EXIT.profileMissing;
    }

    console.log(`Admin role granted to @${promoted.rows[0]?.handle}. Bootstrap is now closed.`);
    return ADMIN_BOOTSTRAP_EXIT.ok;
  } catch (error: unknown) {
    console.error(
      "Bootstrap failed:",
      error instanceof Error ? error.message : "unknown database error",
    );
    return ADMIN_BOOTSTRAP_EXIT.failed;
  } finally {
    await pool.end();
  }
}

void main().then((code) => {
  process.exitCode = code;
});
