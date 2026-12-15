import {
  validateCommunityBuild,
  type CommunityBuildInput,
} from "../src/modules/community/community-build.validator";
import {
  SlidingWindowRateLimiter,
  checkPasswordPolicy,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  parseCookie,
  resolveRole,
  verifyPassword,
} from "../src/modules/community/community-security";

const assert = require("node:assert/strict");
const { test } = require("node:test");

function build(overrides: Partial<CommunityBuildInput> = {}): CommunityBuildInput {
  return {
    title: "Trio Push",
    description: "Aggressive pushes mit Heilung",
    mode: "battleRoyale",
    playstyle: "aggressive",
    shareCode: "FNL1.eyJ2IjoxfQ",
    slots: [
      { slot: 1, weaponId: "athena:ar", label: "" },
      { slot: 2, weaponId: "athena:shotgun", label: "" },
      { slot: 5, weaponId: null, label: "Schilde" },
    ],
    ...overrides,
  };
}

test("community build accepts valid payload and sorts slots", () => {
  const result = validateCommunityBuild(
    build({
      slots: [
        { slot: 5, weaponId: null, label: " Schilde " },
        { slot: 1, weaponId: "athena:ar", label: "" },
      ],
    }),
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.title, "Trio Push");
  assert.equal(result.value.slots[0].slot, 1);
  assert.equal(result.value.slots[1].label, "Schilde");
});

test("share code is validated structurally (tamper protection)", () => {
  for (const shareCode of ["", "ABC", "FNL2.abc", "FNL1.abc$def", `FNL1.${"A".repeat(2100)}`]) {
    const result = validateCommunityBuild(build({ shareCode }));
    assert.equal(result.ok, false, `must reject: ${shareCode.slice(0, 12)}`);
  }
});

test("title, description, mode and playstyle rules are enforced", () => {
  assert.equal(validateCommunityBuild(build({ title: "" })).ok, false);
  assert.equal(validateCommunityBuild(build({ title: "AB" })).ok, false);
  assert.equal(validateCommunityBuild(build({ title: "A".repeat(61) })).ok, false);
  assert.equal(validateCommunityBuild(build({ description: "x".repeat(281) })).ok, false);
  assert.equal(validateCommunityBuild(build({ mode: "creative" as never })).ok, false);
  assert.equal(validateCommunityBuild(build({ playstyle: "chaos" as never })).ok, false);
});

test("slot rules reject invalid, duplicate and foreign entries", () => {
  assert.equal(validateCommunityBuild(build({ slots: [] })).ok, false);
  assert.equal(
    validateCommunityBuild(
      build({
        slots: [
          { slot: 1, weaponId: null, label: "a" },
          { slot: 1, weaponId: null, label: "b" },
        ],
      }),
    ).ok,
    false,
  );
  assert.equal(
    validateCommunityBuild(
      build({
        slots: [
          { slot: 1, weaponId: "athena:ar", label: "" },
          { slot: 2, weaponId: "athena:ar", label: "" },
        ],
      }),
    ).ok,
    false,
  );
  assert.equal(
    validateCommunityBuild(build({ slots: [{ slot: 9 as never, weaponId: null, label: "x" }] })).ok,
    false,
  );
  assert.equal(
    validateCommunityBuild(
      build({ slots: [{ slot: 1, weaponId: "bad id with spaces", label: "" }] }),
    ).ok,
    false,
  );
  assert.equal(
    validateCommunityBuild(build({ slots: [{ slot: 1, weaponId: null, label: "" }] })).ok,
    false,
  );
});

test("password policy rejects weak secrets", () => {
  assert.equal(checkPasswordPolicy("short1").ok, false);
  assert.equal(checkPasswordPolicy("onlyletterslong").ok, false);
  assert.equal(checkPasswordPolicy("1234567890123").ok, false);
  assert.equal(checkPasswordPolicy("GoodPassw0rd!").ok, true);
  assert.equal(checkPasswordPolicy("x".repeat(201)).ok, false);
});

test("password hashes are salted, verifiable and tamper resistant", async () => {
  const first = await hashPassword("GoodPassw0rd!");
  const second = await hashPassword("GoodPassw0rd!");
  assert.notEqual(first, second);
  assert.match(first, /^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.equal(await verifyPassword("GoodPassw0rd!", first), true);
  assert.equal(await verifyPassword("WrongPassw0rd!", first), false);
  assert.equal(await verifyPassword("GoodPassw0rd!", first.replace(/.$/, "0")), false);
  assert.equal(await verifyPassword("GoodPassw0rd!", "not-a-hash"), false);
});

test("session tokens are random and stored only as hashes", () => {
  const token = createSessionToken();
  const other = createSessionToken();
  assert.notEqual(token, other);
  assert.ok(token.length >= 40);
  const hashed = hashSessionToken(token);
  assert.match(hashed, /^[0-9a-f]{64}$/);
  assert.equal(hashSessionToken(token), hashed);
  assert.equal(hashed.includes(token), false);
});

test("cookie parsing only returns the requested cookie", () => {
  assert.equal(parseCookie("a=1; warxhub_session=abc; b=2", "warxhub_session"), "abc");
  assert.equal(parseCookie("warxhub_session=", "warxhub_session"), null);
  assert.equal(parseCookie(undefined, "warxhub_session"), null);
  assert.equal(parseCookie("other=1", "warxhub_session"), null);
});

test("rate limiter blocks after the limit and recovers after the window", () => {
  let now = 0;
  const limiter = new SlidingWindowRateLimiter({ now: () => now, maxKeys: 2 });
  assert.equal(limiter.consume("a", 2, 1000).allowed, true);
  assert.equal(limiter.consume("a", 2, 1000).allowed, true);
  const blocked = limiter.consume("a", 2, 1000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);
  now = 1200;
  assert.equal(limiter.consume("a", 2, 1000).allowed, true);
  assert.equal(limiter.consume("b", 1, 1000).allowed, true);
});

test("roles are derived from stored data, never trusted from input", () => {
  assert.equal(resolveRole("admin"), "admin");
  assert.equal(resolveRole("user"), "user");
  assert.equal(resolveRole("ADMIN"), "user");
  assert.equal(resolveRole("superadmin"), "user");
  assert.equal(resolveRole(null), "user");
});
