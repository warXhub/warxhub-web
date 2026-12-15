import {
  createLoadout,
  decodeShareCode,
  deleteLoadout,
  duplicateLoadout,
  encodeShareCode,
  filterLoadouts,
  isFortniteLoadout,
  sortLoadouts,
  toggleFavorite,
  updateLoadout,
  validateLoadoutInput,
  type FortniteLoadout,
  type FortniteLoadoutInput,
} from "../../frontend/src/lib/fortnite-loadout-model";

const assert = require("node:assert/strict");
const { test } = require("node:test");

function input(overrides: Partial<FortniteLoadoutInput> = {}): FortniteLoadoutInput {
  return {
    name: "Trio Push",
    description: "Aggressive pushes mit Heilung",
    mode: "battleRoyale",
    playstyle: "aggressive",
    author: "Kurt",
    slots: [
      { slot: 1, weaponId: "athena:ar", label: "" },
      { slot: 2, weaponId: "athena:shotgun", label: "" },
      { slot: 5, weaponId: null, label: "Schilde" },
    ],
    ...overrides,
  };
}

function valid(overrides: Partial<FortniteLoadoutInput> = {}): FortniteLoadoutInput {
  const result = validateLoadoutInput(input(overrides));
  if (!result.ok) throw new Error(`fixture invalid: ${result.errors.join(",")}`);
  return result.value;
}

function build(overrides: Partial<FortniteLoadoutInput> = {}, id = "id-1"): FortniteLoadout {
  return createLoadout(valid(overrides), { id, now: "2026-12-10T20:00:00.000Z" });
}

const NOW = "2026-12-10T20:00:00.000Z";
const LATER = "2026-12-10T21:00:00.000Z";

test("valid input is normalized and slots are sorted", () => {
  const result = validateLoadoutInput(
    input({
      slots: [
        { slot: 5, weaponId: null, label: "  Schilde  " },
        { slot: 1, weaponId: "athena:ar", label: "" },
      ],
    }),
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.slots.length, 2);
  assert.equal(result.value.slots[0].slot, 1);
  assert.equal(result.value.slots[1].label, "Schilde");
});

test("name, mode, playstyle and empty loadouts are rejected", () => {
  assert.equal(validateLoadoutInput(input({ name: "AB" })).ok, false);
  assert.equal(validateLoadoutInput(input({ name: "   " })).ok, false);
  assert.equal(validateLoadoutInput(input({ mode: "creative" as never })).ok, false);
  assert.equal(validateLoadoutInput(input({ playstyle: "chaos" as never })).ok, false);
  assert.equal(validateLoadoutInput(input({ slots: [] })).ok, false);

  const noItems = validateLoadoutInput(
    input({ slots: [{ slot: 1, weaponId: null, label: "   " }] }),
  );
  assert.equal(noItems.ok, false);
  if (!noItems.ok) assert.ok(noItems.errors.includes("EMPTY_LOADOUT"));
});

test("duplicate weapons, duplicate slots and invalid slots are rejected", () => {
  assert.equal(
    validateLoadoutInput(
      input({
        slots: [
          { slot: 1, weaponId: "athena:ar", label: "" },
          { slot: 2, weaponId: "athena:ar", label: "" },
        ],
      }),
    ).ok,
    false,
  );
  assert.equal(
    validateLoadoutInput(
      input({
        slots: [
          { slot: 1, weaponId: "athena:ar", label: "" },
          { slot: 1, weaponId: "athena:shotgun", label: "" },
        ],
      }),
    ).ok,
    false,
  );
  const invalidSlot = validateLoadoutInput(
    input({ slots: [{ slot: 9 as never, weaponId: null, label: "X" }] }),
  );
  assert.equal(invalidSlot.ok, false);
  if (!invalidSlot.ok) assert.ok(invalidSlot.errors.includes("INVALID_SLOT"));
});

test("create, edit, delete, duplicate and favorite keep data consistent", () => {
  const created = build({}, "id-1");
  assert.equal(created.favorite, false);
  assert.equal(created.createdAt, NOW);
  assert.equal(created.updatedAt, NOW);

  const edited = updateLoadout(
    created,
    { ...valid(), name: "Trio Push v2", playstyle: "balanced" },
    LATER,
  );
  assert.equal(edited.id, "id-1");
  assert.equal(edited.createdAt, NOW);
  assert.equal(edited.updatedAt, LATER);
  assert.equal(edited.playstyle, "balanced");

  const copy = duplicateLoadout(edited, { id: "id-2", now: LATER });
  assert.equal(copy.id, "id-2");
  assert.notEqual(copy.name, edited.name);
  assert.equal(copy.favorite, false);
  assert.notEqual(copy.slots, edited.slots);

  const favorited = toggleFavorite([edited, copy], "id-2", LATER);
  assert.equal(favorited.find((entry) => entry.id === "id-2")?.favorite, true);
  assert.equal(favorited.find((entry) => entry.id === "id-1")?.favorite, false);

  const remaining = deleteLoadout(favorited, "id-1");
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, "id-2");
});

test("filters combine mode, playstyle, favorites, weapon and free text", () => {
  const base = build({}, "a");
  const favoriteZero = {
    ...build({ mode: "zeroBuild", name: "Zero Turtle", playstyle: "defensive" }, "b"),
    favorite: true,
  };
  const all = [base, favoriteZero];

  assert.equal(filterLoadouts(all, { mode: "zeroBuild" }).length, 1);
  assert.equal(filterLoadouts(all, { playstyle: "aggressive" }).length, 1);
  assert.equal(filterLoadouts(all, { favoritesOnly: true }).length, 1);
  assert.equal(filterLoadouts(all, { query: "turtle" }).length, 1);
  assert.equal(filterLoadouts(all, { query: "schilde" }).length, 2);
  assert.equal(filterLoadouts(all, { weaponId: "athena:shotgun" }).length, 2);

  assert.deepEqual(sortLoadouts(all, "nameAsc").map((entry) => entry.id), ["a", "b"]);
  assert.equal(sortLoadouts(all, "favoriteFirst")[0].id, "b");
});

test("share codes round-trip, stay URL-safe and reject tampering", () => {
  const loadout = build({ name: "Build mit Ümlauten & Zeichen" }, "share-1");
  const code = encodeShareCode(loadout);
  assert.match(code, /^FNL1\.[A-Za-z0-9_-]+$/);

  const decoded = decodeShareCode(code);
  assert.ok(decoded);
  assert.equal(decoded?.name, "Build mit Ümlauten & Zeichen");
  assert.equal(decoded?.slots.length, 3);
  assert.equal(decoded?.mode, "battleRoyale");
  assert.equal(decoded?.author, "Kurt");

  assert.equal(decodeShareCode("FNL1.%%%"), null);
  assert.equal(decodeShareCode("FNL2.abc"), null);
  assert.equal(decodeShareCode(""), null);
  assert.equal(decodeShareCode(`FNL1.${"A".repeat(2100)}`), null);
});

test("isFortniteLoadout rejects foreign or corrupted records", () => {
  const loadout = build({}, "x");
  assert.equal(isFortniteLoadout(loadout), true);
  assert.equal(isFortniteLoadout({ ...loadout, id: "" }), false);
  assert.equal(isFortniteLoadout({ ...loadout, createdAt: "nope" }), false);
  assert.equal(isFortniteLoadout({ ...loadout, mode: "creative" }), false);
  assert.equal(isFortniteLoadout({ ...loadout, slots: [] }), false);
  assert.equal(isFortniteLoadout(null), false);
  assert.equal(isFortniteLoadout("loadout"), false);
});


