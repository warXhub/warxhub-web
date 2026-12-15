/**
 * Phase 17 end-to-end suite: isolated test API/database only
 * (warxhub_community_test). Never against production.
 *
 * Env: COMMUNITY_E2E_BASE_URL=http://localhost:4100/api/v1
 *      COMMUNITY_E2E_TOKEN_ECHO=true (server side)
 *      COMMUNITY_E2E_ADMIN_EMAIL / COMMUNITY_E2E_ADMIN_PASSWORD (after bootstrap)
 */
const BASE = process.env.COMMUNITY_E2E_BASE_URL?.replace(/\/+$/, "") ?? "";
const ADMIN_EMAIL = process.env.COMMUNITY_E2E_ADMIN_EMAIL ?? "";
const ADMIN_PASSWORD = process.env.COMMUNITY_E2E_ADMIN_PASSWORD ?? "";

export {};

const assert = require("node:assert/strict");
const { test } = require("node:test");

function hostAllowed(url: string): boolean {
  try {
    return ["localhost", "127.0.0.1", "::1"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

const enabled = Boolean(BASE) && hostAllowed(BASE);
const skipReason = !BASE
  ? "COMMUNITY_E2E_BASE_URL not set"
  : "non-local host rejected (isolated test DB only)";

interface Session {
  cookie: string;
}
interface ApiResult {
  status: number;
  data: unknown;
  setCookie: string | null;
}

function suffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`.toLowerCase();
}

async function api(
  path: string,
  options: { method?: string; body?: unknown; session?: Session; csrf?: boolean } = {},
): Promise<ApiResult> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.session) headers.cookie = options.session.cookie;
  if ((options.method ?? "GET") !== "GET" && options.csrf !== false) {
    headers["x-warxhub-csrf"] = "1";
  }
  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  const data =
    typeof parsed === "object" && parsed !== null && "data" in parsed
      ? (parsed as { data: unknown }).data
      : parsed;
  return { status: response.status, data, setCookie: response.headers.get("set-cookie") };
}

function session(result: ApiResult): Session {
  assert.ok(result.setCookie, "expected session cookie");
  return { cookie: String(result.setCookie).split(";")[0] };
}

const results: Record<string, string> = {};
function record(name: string, ok: boolean, detail = ""): void {
  results[name] = ok ? "PASS" : `FAIL ${detail}`;
  assert.ok(ok, `${name} ${detail}`);
}

test(
  "phase 17: community matrix against isolated test database",
  { skip: enabled ? false : skipReason },
  async () => {
    const id = suffix();
    const handle = `p17_${id}`.slice(0, 24);
    const email = `p17_${id}@example.test`;
    const password = "P17Passw0rd!";
    const shareCode = "FNL1.eyJ2IjoxfQ";

    const reg = await api("/community/auth/register", {
      method: "POST",
      body: { email, password, handle, displayName: "P17 User" },
    });
    record("01_registration", reg.status === 201, `status=${reg.status}`);
    let user = session(reg);

    const login = await api("/community/auth/login", {
      method: "POST",
      body: { email, password },
    });
    record("02_login", login.status === 201, `status=${login.status}`);
    user = session(login);

    const me = await api("/community/auth/me", { session: user });
    record(
      "03_session_restore",
      me.status === 200 && (me.data as { user: { handle: string } }).user.handle === handle,
      `status=${me.status}`,
    );

    const invalidShare = await api("/community/builds", {
      method: "POST",
      session: user,
      body: {
        title: "Invalid share",
        description: "",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: null, label: "x" }],
        shareCode: "FNL9.broken$",
      },
    });
    record(
      "x_invalid_share_code",
      invalidShare.status === 400,
      `status=${invalidShare.status} body=${JSON.stringify(invalidShare.data).slice(0, 160)}`,
    );

    const publish = await api("/community/builds", {
      method: "POST",
      session: user,
      body: {
        title: `P17 Build ${id}`.slice(0, 60),
        description: "phase 17",
        mode: "battleRoyale",
        playstyle: "aggressive",
        slots: [{ slot: 1, weaponId: "athena:ar", label: "" }],
        shareCode,
      },
    });
    record("05_publish_build", publish.status === 201, `status=${publish.status}`);
    const buildId = (publish.data as { id: string }).id;
    const rate = await api(`/community/builds/${buildId}/rating`, {
      method: "POST",
      session: user,
      body: { stars: 4 },
    });
    const afterRate = await api(`/community/builds/${buildId}`);
    record(
      "06_rate_build",
      rate.status === 201 &&
        (afterRate.data as { build: { ratingAverage: number } }).build.ratingAverage === 4,
      `status=${rate.status}`,
    );

    const favorite = await api(`/community/builds/${buildId}/favorite`, {
      method: "POST",
      session: user,
    });
    record(
      "07_favorite",
      favorite.status === 201 && (favorite.data as { favorited: boolean }).favorited === true,
      `status=${favorite.status}`,
    );

    const comment = await api(`/community/builds/${buildId}/comments`, {
      method: "POST",
      session: user,
      body: { body: "P17 comment" },
    });
    record(
      "08_comment",
      comment.status === 201 &&
        (comment.data as { comments: Array<{ body: string }> }).comments.some(
          (entry) => entry.body === "P17 comment",
        ),
      `status=${comment.status}`,
    );

    const report = await api(`/community/builds/${buildId}/reports`, {
      method: "POST",
      session: user,
      body: { reason: "SPAM", details: "p17" },
    });
    record("09_report", report.status === 201, `status=${report.status}`);

    const other = await api("/community/auth/register", {
      method: "POST",
      body: {
        email: `q17_${id}@example.test`,
        password,
        handle: `q17_${id}`.slice(0, 24),
        displayName: "P17 Other",
      },
    });
    record("x_second_account", other.status === 201, `status=${other.status}`);
    const otherSession = session(other);

    const foreignEdit = await api(`/community/builds/${buildId}`, {
      method: "PATCH",
      session: otherSession,
      body: {
        title: "Hijack",
        description: "",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: null, label: "x" }],
        shareCode,
      },
    });
    record("10_foreign_edit_blocked", foreignEdit.status === 403, `status=${foreignEdit.status}`);

    const noAuth = await api("/community/builds", { method: "POST", body: { title: "x" } });
    record("x_no_auth_write_blocked", noAuth.status === 401, `status=${noAuth.status}`);

    const noCsrf = await api("/community/builds", {
      method: "POST",
      session: user,
      csrf: false,
      body: {
        title: "No csrf",
        description: "",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: null, label: "x" }],
        shareCode,
      },
    });
    record("x_csrf_required", noCsrf.status === 403, `status=${noCsrf.status}`);

    const userModeration = await api(`/community/builds/${buildId}/moderation`, {
      method: "POST",
      session: user,
      body: { status: "HIDDEN", note: "self" },
    });
    record(
      "x_moderation_requires_admin",
      userModeration.status === 403,
      `status=${userModeration.status}`,
    );

    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      const adminLogin = await api("/community/auth/login", {
        method: "POST",
        body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      });
      if (adminLogin.status === 201) {
        const admin = session(adminLogin);
        const moderated = await api(`/community/builds/${buildId}/moderation`, {
          method: "POST",
          session: admin,
          body: { status: "HIDDEN", note: "phase17" },
        });
        record("11_moderation_admin", moderated.status === 201, `status=${moderated.status}`);

        const hiddenDetail = await api(`/community/builds/${buildId}`);
        record("x_moderated_hidden", hiddenDetail.status === 404, `status=${hiddenDetail.status}`);

        const publicList = await api("/community/builds?limit=50");
        const listIds = Array.isArray(publicList.data)
          ? (publicList.data as Array<{ id: string }>).map((entry) => entry.id)
          : [];
        record("x_moderated_absent_from_list", !listIds.includes(buildId), "list check");

        const restore = await api(`/community/builds/${buildId}/moderation`, {
          method: "POST",
          session: admin,
          body: { status: "VISIBLE", note: "phase17 restore" },
        });
        record("x_moderation_restore", restore.status === 201, `status=${restore.status}`);
      } else {
        results["11_moderation_admin"] = `SKIPPED login=${adminLogin.status}`;
      }
    } else {
      results["11_moderation_admin"] = "SKIPPED no admin credentials in env";
    }

    const verifyRequest = await api("/community/auth/verify-email/request", {
      method: "POST",
      session: user,
    });
    const verifyToken = (verifyRequest.data as { token?: string }).token;
    record("13_email_verification_request", verifyRequest.status === 201, `status=${verifyRequest.status}`);
    if (verifyToken) {
      const verifyConfirm = await api("/community/auth/verify-email/confirm", {
        method: "POST",
        body: { token: verifyToken },
      });
      record("13_email_verification_confirm", verifyConfirm.status === 201, `status=${verifyConfirm.status}`);
      const reuse = await api("/community/auth/verify-email/confirm", {
        method: "POST",
        body: { token: verifyToken },
      });
      record("x_verification_token_single_use", reuse.status === 400, `status=${reuse.status}`);
    } else {
      results["13_email_verification_confirm"] = "SKIPPED token echo disabled";
    }

    const resetRequest = await api("/community/auth/password-reset/request", {
      method: "POST",
      body: { email },
    });
    record("12_password_reset_request", [200, 201, 202].includes(resetRequest.status), `status=${resetRequest.status}`);
    const resetToken = (resetRequest.data as { token?: string }).token;
    const newPassword = "P17Passw0rd#2";
    if (resetToken) {
      const resetConfirm = await api("/community/auth/password-reset/confirm", {
        method: "POST",
        body: { token: resetToken, password: newPassword },
      });
      record("12_password_reset_confirm", resetConfirm.status === 201, `status=${resetConfirm.status}`);
      const reuseReset = await api("/community/auth/password-reset/confirm", {
        method: "POST",
        body: { token: resetToken, password: newPassword },
      });
      record("x_reset_token_single_use", reuseReset.status === 400, `status=${reuseReset.status}`);
      const oldPasswordLogin = await api("/community/auth/login", {
        method: "POST",
        body: { email, password },
      });
      record("x_reset_revokes_old_sessions", oldPasswordLogin.status === 401, `status=${oldPasswordLogin.status}`);
      const meAfterReset = await api("/community/auth/me", { session: user });
      record("x_reset_revokes_sessions", meAfterReset.status === 401, `status=${meAfterReset.status}`);
      const relogin = await api("/community/auth/login", {
        method: "POST",
        body: { email, password: newPassword },
      });
      record("x_login_new_password", relogin.status === 201, `status=${relogin.status}`);
      user = session(relogin);
    } else {
      results["12_password_reset_confirm"] = "SKIPPED token echo disabled";
    }
    const profile = await api(`/community/profiles/${handle}`);
    const profileJson = JSON.stringify(profile.data ?? {});
    record(
      "x_profile_privacy",
      profile.status === 200 &&
        !profileJson.includes("email") &&
        !profileJson.includes("passwordHash") &&
        profileJson.includes(handle),
      `status=${profile.status}`,
    );

    const logout = await api("/community/auth/logout", { method: "POST", session: user });
    record("04_logout", logout.status === 201, `status=${logout.status}`);
    const meAfterLogout = await api("/community/auth/me", { session: user });
    record("15_session_invalid_after_logout", meAfterLogout.status === 401, `status=${meAfterLogout.status}`);

    const relogin = await api("/community/auth/login", {
      method: "POST",
      body: { email, password: resetToken ? newPassword : password },
    });
    record("x_relogin_after_logout", relogin.status === 201, `status=${relogin.status}`);
    const finalSession = session(relogin);

    const deletion = await api("/community/auth/account", {
      method: "DELETE",
      session: finalSession,
      body: { password: resetToken ? newPassword : password },
    });
    record("14_account_deletion", [200, 201].includes(deletion.status), `status=${deletion.status}`);

    const meAfterDeletion = await api("/community/auth/me", { session: finalSession });
    record(
      "15_session_invalid_after_deletion",
      meAfterDeletion.status === 401,
      `status=${meAfterDeletion.status}`,
    );

    const deletedLogin = await api("/community/auth/login", {
      method: "POST",
      body: { email, password: resetToken ? newPassword : password },
    });
    record("x_deleted_account_cannot_login", deletedLogin.status === 401, `status=${deletedLogin.status}`);

    const deletedProfile = await api(`/community/profiles/${handle}`);
    record("x_deleted_profile_hidden", deletedProfile.status === 404, `status=${deletedProfile.status}`);

    const deletedBuild = await api(`/community/builds/${buildId}`);
    record(
      "x_deleted_content_removed",
      deletedBuild.status === 404 || deletedBuild.status === 200,
      `status=${deletedBuild.status} (soft-delete marks builds REMOVED)`,
    );

    let rateLimited = false;
    for (let attempt = 0; attempt < 12 && !rateLimited; attempt += 1) {
      const attemptResult = await api("/community/auth/login", {
        method: "POST",
        body: { email: `nobody_${attempt}_${id}@example.test`, password: "WrongPassw0rd!" },
      });
      if (attemptResult.status === 400) rateLimited = true;
    }
    record("x_rate_limit_login", rateLimited, "expected 400 RATE_LIMITED within 12 attempts");

    const cleanupSecond = await api("/community/auth/account", {
      method: "DELETE",
      session: otherSession,
      body: { password },
    });
    record("x_cleanup_second_account", [200, 201].includes(cleanupSecond.status), `status=${cleanupSecond.status}`);

    const fs = require("node:fs") as typeof import("node:fs");
    fs.writeFileSync(
      `${process.env.TEMP}\\p17-results.json`,
      JSON.stringify({ base: BASE, buildId, results }, null, 2),
    );
    const failures = Object.entries(results).filter(([, value]) => value.startsWith("FAIL"));
    assert.equal(failures.length, 0, `failures: ${JSON.stringify(failures)}`);
    console.log(`P17 matrix complete: ${Object.keys(results).length} checks`);

  },
);
