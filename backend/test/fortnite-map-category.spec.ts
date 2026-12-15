import { categoryFromProviderId } from "../src/modules/fortnite/fortnite-map.provider";

const assert = require("node:assert/strict");
const { test } = require("node:test");

test("category comes from the provider id token, never from a localized name", () => {
  assert.equal(
    categoryFromProviderId("Athena.Location.UnNamedPOI.Landmark.09"),
    "LANDMARK",
  );
  assert.equal(categoryFromProviderId("Athena.Location.POI.Generic.01"), "NAMED_LOCATION");
  assert.equal(categoryFromProviderId("Athena.Location.NamedPOI.Tilted"), "NAMED_LOCATION");
  assert.equal(categoryFromProviderId(null), "NAMED_LOCATION");
  assert.equal(categoryFromProviderId(""), "NAMED_LOCATION");
});

test("no category is invented for POIs without a landmark token", () => {
  // Names that merely contain category-like words must not influence the result.
  for (const id of [
    "Athena.Location.POI.Generic.07",
    "Athena.Location.POI.Generic.08",
  ]) {
    assert.equal(categoryFromProviderId(id), "NAMED_LOCATION");
  }
});