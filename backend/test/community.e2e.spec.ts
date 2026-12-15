/**
 * Community end-to-end suite.
 *
 * Runs ONLY against an explicitly provided test API:
 *   COMMUNITY_E2E_BASE_URL=http://localhost:4000/api/v1
 *   COMMUNITY_E2E_TOKEN_ECHO=true   (server-side echo for reset/verify tokens)
 *
 * Safety rails:
 * - refuses non-local hosts unless COMMUNITY_E2E_ALLOW_REMOTE=true
 * - creates its own random account, never touches existing data
 * - cleans up by soft-deleting the account it created
 */
const BASE = process.env.COMMUNITY_E2E_BASE_URL?.replace(/\/+$/, "");
const ALLOW_REMOTE = process.env.COMMUNITY_E2E_ALLOW_REMOTE === "true";

export {};

const assert = require("node:assert/strict");
const { test } = require("node:test");

function hostAllowed(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    if (["localhost", "127.0.0.1", "::1"].includes(host)) return true;
    return ALLOW_REMOTE;
  } catch {
    return false;
  }
}

const enabled = Boolean(BASE) && hostAllowed(BASE ?? "");
const skipReason = !BASE
  ? "COMMUNITY_E2E_BASE_URL not set (no test database available)"
  : "remote host blocked (set COMMUNITY_E2E_ALLOW_REMOTE=true only for a dedicated test env)";

interface Session {
  cookie: string;
}

function uniqueSuffix(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

async function call(
  path: string,
  options: { method?: string; body?: unknown; session?: Session; csrf?: boolean } = {},
): Promise<{ status: number; data: unknown; setCookie: string | null }> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.session) headers.cookie = options.session.cookie;
  if ((options.method ?? "GET") !== "GET" && (options.csrf ?? true)) {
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
  const setCookie = response.headers.get("set-cookie");
  const data =
    typeof parsed === "object" && parsed !== null && "data" in parsed
      ? (parsed as { data: unknown }).data
      : parsed;
  const session = setCookie
    ? { cookie: setCookie.split(";")[0] }
    : undefined;
  void session;
  return { status: response.status, data, setCookie };
}

function sessionFrom(setCookie: string | null): Session {
  assert.ok(setCookie, "expected a session cookie");
  return { cookie: String(setCookie).split(";")[0] };
}

void test;
void enabled;
void skipReason;
void call;
void sessionFrom;
void uniqueSuffix;
void assert;

test(
  "community end-to-end: register → build → rate/favorite/comment/report → moderation guards → delete account",
  { skip: enabled ? false : skipReason },
  async () => {
    const suffix = uniqueSuffix();
    const handle = `e2e_${suffix}`.slice(0, 24).toLowerCase();
    const email = `e2e_${suffix}@example.test`;
    const password = "E2ePassw0rd!";
    const secondHandle = `e2f_${suffix}`.slice(0, 24).toLowerCase();
    const secondEmail = `e2f_${suffix}@example.test`;

    const register = await call("/community/auth/register", {
      method: "POST",
      body: { email, password, handle, displayName: "E2E User" },
    });
    assert.equal(register.status, 201, "registration should return 201");
    let session = sessionFrom(register.setCookie);

    const login = await call("/community/auth/login", {
      method: "POST",
      body: { email, password },
    });
    assert.equal(login.status, 201, "login should return 201");
    session = sessionFrom(login.setCookie);

    const me = await call("/community/auth/me", { session });
    assert.equal(me.status, 200);
    assert.equal((me.data as { user: { handle: string } }).user.handle, handle);

    const publish = await call("/community/builds", {
      method: "POST",
      session,
      body: {
        title: `E2E Build ${suffix}`.slice(0, 60),
        description: "End-to-end test build",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: "athena:ar", label: "" }],
        shareCode: "FNL1.eyJ2IjoxfQ",
      },
    });
    assert.equal(publish.status, 201, "publish should return 201");
    const buildId = (publish.data as { id: string }).id;
    assert.ok(buildId);

    const rate = await call(`/community/builds/${buildId}/rating`, {
      method: "POST",
      session,
      body: { stars: 5 },
    });
    assert.equal(rate.status, 201);
    const afterRate = await call(`/community/builds/${buildId}`);
    assert.equal(afterRate.status, 200);
    assert.equal((afterRate.data as { build: { ratingAverage: number } }).build.ratingAverage, 5);

    const favorite = await call(`/community/builds/${buildId}/favorite`, {
      method: "POST",
      session,
    });
    assert.equal(favorite.status, 201);
    assert.equal((favorite.data as { favorited: boolean }).favorited, true);

    const comment = await call(`/community/builds/${buildId}/comments`, {
      method: "POST",
      session,
      body: { body: "E2E comment" },
    });
    assert.equal(comment.status, 201);
    assert.ok(
      (comment.data as { comments: Array<{ body: string }> }).comments.some(
        (entry) => entry.body === "E2E comment",
      ),
    );

    const report = await call(`/community/builds/${buildId}/reports`, {
      method: "POST",
      session,
      body: { reason: "SPAM", details: "e2e" },
    });
    assert.equal(report.status, 201);

    const second = await call("/community/auth/register", {
      method: "POST",
      body: {
        email: secondEmail,
        password,
        handle: secondHandle,
        displayName: "E2E Second",
      },
    });
    assert.equal(second.status, 201);
    const secondSession = sessionFrom(second.setCookie);

    const foreignEdit = await call(`/community/builds/${buildId}`, {
      method: "PATCH",
      session: secondSession,
      body: {
        title: "Hijacked",
        description: "",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: null, label: "x" }],
        shareCode: "FNL1.eyJ2IjoxfQ",
      },
    });
    assert.equal(foreignEdit.status, 403, "foreign edits must be rejected");

    const unauthenticated = await call("/community/builds", {
      method: "POST",
      body: { title: "x" },
    });
    assert.equal(unauthenticated.status, 401, "writes require a session");

    const noCsrf = await call("/community/builds", {
      method: "POST",
      session,
      csrf: false,
      body: {
        title: "No CSRF",
        description: "",
        mode: "battleRoyale",
        playstyle: "balanced",
        slots: [{ slot: 1, weaponId: null, label: "x" }],
        shareCode: "FNL1.eyJ2IjoxfQ",
      },
    });
    assert.equal(noCsrf.status, 403, "mutations require the CSRF header");

    const moderation = await call(`/community/builds/${buildId}/moderation`, {
      method: "POST",
      session,
      body: { status: "HIDDEN", note: "e2e" },
    });
    assert.equal(moderation.status, 403, "moderation requires the admin role");

    const reset = await call("/community/auth/password-reset/request", {
      method: "POST",
      body: { email },
    });
    assert.ok([200, 201, 202].includes(reset.status), "reset answers generically");
    const resetToken = (reset.data as { token?: string }).token;
    if (resetToken) {
      const confirm = await call("/community/auth/password-reset/confirm", {
        method: "POST",
        body: { token: resetToken, password: "E2ePassw0rd#2" },
      });
      assert.ok([200, 201].includes(confirm.status));
    }

    const logout = await call("/community/auth/logout", { method: "POST", session });
    assert.ok([200, 201].includes(logout.status));
    const afterLogout = await call("/community/auth/me", { session });
    assert.equal(afterLogout.status, 401, "logout must revoke the session");

    const relogin = await call("/community/auth/login", {
      method: "POST",
      body: { email, password: resetToken ? "E2ePassw0rd#2" : password },
    });
    assert.equal(relogin.status, 201, "login after logout should work");
    const finalSession = sessionFrom(relogin.setCookie);

    const deletion = await call("/community/auth/account", {
      method: "DELETE",
      session: finalSession,
      body: { password: resetToken ? "E2ePassw0rd#2" : password },
    });
    assert.ok([200, 201].includes(deletion.status), "account deletion should succeed");
    const afterDeletion = await call("/community/auth/me", { session: finalSession });
    assert.equal(afterDeletion.status, 401, "sessions must be revoked on deletion");

    const secondDeletion = await call("/community/auth/account", {
      method: "DELETE",
      session: secondSession,
      body: { password },
    });
    assert.ok([200, 201].includes(secondDeletion.status));
  },
);
