import {
  ADMIN_BOOTSTRAP_EXIT,
  canBootstrapAdmin,
  normalizeBootstrapEmail,
} from "../src/modules/community/community-bootstrap";

const assert = require("node:assert/strict");
const { test } = require("node:test");

test("bootstrap is only allowed while no admin exists", () => {
  assert.equal(canBootstrapAdmin(0), true);
  assert.equal(canBootstrapAdmin(1), false);
  assert.equal(canBootstrapAdmin(5), false);
  assert.equal(canBootstrapAdmin(-1), true);
  assert.equal(canBootstrapAdmin(Number.NaN), false);
});

test("bootstrap emails are normalised and validated", () => {
  assert.equal(normalizeBootstrapEmail(" Admin@Example.COM "), "admin@example.com");
  assert.equal(normalizeBootstrapEmail("no-at-sign"), null);
  assert.equal(normalizeBootstrapEmail("a@b"), null);
  assert.equal(normalizeBootstrapEmail(""), null);
  assert.equal(normalizeBootstrapEmail(undefined), null);
});

test("bootstrap exit codes are stable and distinct", () => {
  const codes = Object.values(ADMIN_BOOTSTRAP_EXIT);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(ADMIN_BOOTSTRAP_EXIT.ok, 0);
});
