import { test } from "node:test";
import * as assert from "node:assert/strict";
import { ForbiddenException } from "@nestjs/common";
import {
  SourceRightsService,
  type SourceApprovalStatus,
  type SourceRightsRecord,
} from "../src/modules/data-intel/source-rights.service";

function record(
  overrides: Partial<SourceRightsRecord> = {},
): SourceRightsRecord {
  return {
    sourceId: "fortnite_api_com",
    providerName: "Fortnite-API.com",
    sourceUrl: "https://fortnite-api.com/",
    apiEndpoint: null,
    licenseType: "Public API Metadata",
    commercialAllowed: true,
    storageAllowed: true,
    redistributionAllowed: false,
    imageHostingAllowed: true,
    attributionRequired: true,
    derivativeAllowed: true,
    retentionLimitHours: null,
    evidenceUrl: null,
    verifiedAt: null,
    approvalStatus: "APPROVED",
    gameRightsCleared: true,
    notes: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function toRow(record: SourceRightsRecord): Record<string, unknown> {
  return {
    source_id: record.sourceId,
    provider_name: record.providerName,
    source_url: record.sourceUrl,
    api_endpoint: record.apiEndpoint,
    license_type: record.licenseType,
    commercial_allowed: record.commercialAllowed,
    storage_allowed: record.storageAllowed,
    redistribution_allowed: record.redistributionAllowed,
    image_hosting_allowed: record.imageHostingAllowed,
    attribution_required: record.attributionRequired,
    derivative_allowed: record.derivativeAllowed,
    retention_limit_hours: record.retentionLimitHours,
    evidence_url: record.evidenceUrl,
    verified_at: record.verifiedAt,
    approval_status: record.approvalStatus,
    game_rights_cleared: record.gameRightsCleared,
    notes: record.notes,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

function makeService(options: {
  configured?: boolean;
  rows?: SourceRightsRecord[] | null; // null => query throws (DB-Fehler)
}): SourceRightsService {
  const configured = options.configured ?? true;
  const databaseService = {
    isConfigured: () => configured,
    getPool: () => ({
      query: async () => {
        if (options.rows === null) {
          throw new Error("database unavailable");
        }
        return { rows: (options.rows ?? []).map(toRow) };
      },
    }),
  };
  return new SourceRightsService(
    databaseService as unknown as ConstructorParameters<
      typeof SourceRightsService
    >[0],
  );
}

async function expectForbidden(promise: Promise<unknown>): Promise<void> {
  await assert.rejects(promise, ForbiddenException);
}

const status = (approvalStatus: SourceApprovalStatus): Partial<SourceRightsRecord> =>
  ({ approvalStatus });

test("LIVE_DISPLAY erlaubt nur bei APPROVED + commercial_allowed=true", async () => {
  const service = makeService({ rows: [record()] });
  const result = await service.assertSourceActionAllowed(
    "fortnite_api_com",
    "LIVE_DISPLAY",
  );
  assert.equal(result.approvalStatus, "APPROVED");
  assert.equal(result.commercialAllowed, true);
});

test("LIVE_DISPLAY gesperrt bei PENDING", async () => {
  const service = makeService({ rows: [record(status("PENDING"))] });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei CONDITIONAL", async () => {
  const service = makeService({ rows: [record(status("CONDITIONAL"))] });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei BLOCKED", async () => {
  const service = makeService({ rows: [record(status("BLOCKED"))] });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei UNVERIFIED (fehlender Registry-Eintrag)", async () => {
  const service = makeService({ rows: [] });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei fehlendem Registry-Eintrag (null)", async () => {
  const service = makeService({ rows: [] });
  await expectForbidden(
    service.assertSourceActionAllowed("unbekannt", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei Datenbankfehler (fail-closed)", async () => {
  const service = makeService({ rows: null });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt wenn Registry nicht konfiguriert ist", async () => {
  const service = makeService({ configured: false });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("LIVE_DISPLAY gesperrt bei APPROVED aber commercial_allowed=false", async () => {
  const service = makeService({
    rows: [record({ commercialAllowed: false })],
  });
  await expectForbidden(
    service.assertSourceActionAllowed("fortnite_api_com", "LIVE_DISPLAY"),
  );
});

test("PERSIST_ARCHIVE erlaubt nur bei storage_allowed=true", async () => {
  const allowed = makeService({ rows: [record({ storageAllowed: true })] });
  await allowed.assertSourceActionAllowed("fortnite_api_com", "PERSIST_ARCHIVE");

  const denied = makeService({ rows: [record({ storageAllowed: false })] });
  await expectForbidden(
    denied.assertSourceActionAllowed("fortnite_api_com", "PERSIST_ARCHIVE"),
  );
});

test("HOST_IMAGES erlaubt nur bei image_hosting_allowed + game_rights_cleared", async () => {
  const allowed = makeService({ rows: [record()] });
  await allowed.assertSourceActionAllowed("fortnite_api_com", "HOST_IMAGES");

  const noImages = makeService({
    rows: [record({ imageHostingAllowed: false })],
  });
  await expectForbidden(
    noImages.assertSourceActionAllowed("fortnite_api_com", "HOST_IMAGES"),
  );

  const noGameRights = makeService({
    rows: [record({ gameRightsCleared: false })],
  });
  await expectForbidden(
    noGameRights.assertSourceActionAllowed("fortnite_api_com", "HOST_IMAGES"),
  );
});
