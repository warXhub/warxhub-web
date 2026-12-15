import { test } from "node:test";
import * as assert from "node:assert/strict";
import {
  validateGameDataRecord,
  validateFortniteMetadataRecord,
  type GuardrailResult,
} from "../src/modules/data-intel/validation/guardrail-validator";
import type { GameDataSourceConfiguration } from "../src/modules/data-intel/connectors/game-data-connector";

const source: GameDataSourceConfiguration = {
  gameSlug: "fortnite",
  sourceSlug: "fortnite-api-public-json",
  sourceName: "Fortnite-API (Public JSON)",
  url: "https://fortnite-api.com/v1/map",
  rightsSourceId: "fortnite_api_com",
  licenseType: "Public API Metadata",
  commercialUseAllowed: true,
  licenseReviewed: true,
  fetchIntervalMinutes: 60,
};

const mapPoi = {
  kind: "MAP_POI",
  entityType: "PATCH_NOTE",
  externalId: "map:athena.landmark.test",
  name: "Test-POI",
  names: { de: "Test-POI DE", en: "Test POI EN" },
  location: { x: 12, y: 34 },
};

function reason(result: GuardrailResult): string {
  if (result.outcome === "QUARANTINE") {
    return result.reason;
  }
  return "";
}

test("PENDING => QUARANTINE statt AUTO_PUBLISHED", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi, {
    rightsStatus: "PENDING",
    rightsConfirmed: false,
  });
  assert.equal(result.outcome, "QUARANTINE");
  assert.match(reason(result), /SOURCE_RIGHTS_NOT_CONFIRMED/);
});

test("UNVERIFIED => QUARANTINE", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi, {
    rightsStatus: "UNVERIFIED",
    rightsConfirmed: false,
  });
  assert.equal(result.outcome, "QUARANTINE");
  assert.match(reason(result), /SOURCE_RIGHTS_NOT_CONFIRMED/);
});

test("BLOCKED => QUARANTINE", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi, {
    rightsStatus: "BLOCKED",
    rightsConfirmed: false,
  });
  assert.equal(result.outcome, "QUARANTINE");
});

test("CONDITIONAL => QUARANTINE", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi, {
    rightsStatus: "CONDITIONAL",
    rightsConfirmed: false,
  });
  assert.equal(result.outcome, "QUARANTINE");
});

test("fehlende Autorisierung (undefined) => QUARANTINE (fail-closed)", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi);
  assert.equal(result.outcome, "QUARANTINE");
  assert.match(reason(result), /SOURCE_RIGHTS_NOT_CONFIRMED: UNVERIFIED/);
});

test("AUTO_PUBLISHED nur bei bestätigten Rechten", () => {
  const result = validateGameDataRecord("fortnite", source, mapPoi, {
    rightsStatus: "APPROVED",
    rightsConfirmed: true,
  });
  assert.equal(result.outcome, "AUTO_PUBLISHED");
});

test("APPROVED aber statische Connector-Angabe commercialUseAllowed=false => QUARANTINE", () => {
  const result = validateGameDataRecord(
    "fortnite",
    { ...source, commercialUseAllowed: false },
    mapPoi,
    { rightsStatus: "APPROVED", rightsConfirmed: true },
  );
  assert.equal(result.outcome, "QUARANTINE");
  assert.match(reason(result), /COMMERCIAL_USE_NOT_ALLOWED/);
});

test("PENDING wird auch bei schema-gültigem Datensatz nicht hochgestuft", () => {
  const result = validateFortniteMetadataRecord(source, mapPoi, {
    rightsStatus: "PENDING",
    rightsConfirmed: false,
  });
  assert.equal(result.outcome, "QUARANTINE");
});

test("Fortnite-Metadaten mit bestätigten Rechten => AUTO_PUBLISHED", () => {
  const result = validateFortniteMetadataRecord(source, mapPoi, {
    rightsStatus: "APPROVED",
    rightsConfirmed: true,
  });
  assert.equal(result.outcome, "AUTO_PUBLISHED");
});
