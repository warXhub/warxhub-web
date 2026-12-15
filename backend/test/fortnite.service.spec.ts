import { test } from "node:test";
import * as assert from "node:assert/strict";
import { FortniteService } from "../src/modules/fortnite/fortnite.service";
import {
  FORTNITE_SOURCE_METADATA,
  type FortniteLiveSnapshot,
  type FortnitePoi,
  type FortnitePlaylistMode,
} from "../src/modules/fortnite/fortnite.types";
import type { SourceApprovalStatus } from "../src/modules/data-intel/source-rights.service";

const POI: FortnitePoi = {
  id: "Athena.Location.POI.Generic.01",
  name: { de: "POI DE", en: "POI EN" },
  location: { x: 100, y: -50 },
};

function makeRights(options: {
  approvalStatus?: SourceApprovalStatus;
  commercialAllowed?: boolean;
  missing?: boolean;
  dbError?: boolean;
}) {
  return {
    getSourceById: async () => {
      if (options.dbError) {
        throw new Error("db down");
      }
      if (options.missing) {
        return null;
      }
      return {
        sourceId: "fortnite_api_com",
        providerName: "Fortnite-API.com",
        sourceUrl: "https://fortnite-api.com/",
        apiEndpoint: null,
        licenseType: "Public API Metadata",
        commercialAllowed: options.commercialAllowed ?? true,
        storageAllowed: false,
        redistributionAllowed: false,
        imageHostingAllowed: false,
        attributionRequired: true,
        derivativeAllowed: false,
        retentionLimitHours: null,
        evidenceUrl: null,
        verifiedAt: null,
        approvalStatus: options.approvalStatus ?? "APPROVED",
        gameRightsCleared: false,
        notes: null,
        createdAt: null,
        updatedAt: null,
      };
    },
  };
}

function makeCache(deletes: string[]) {
  return {
    get: () => null,
    set: () => {},
    delete: (key: string) => {
      deletes.push(key);
    },
  };
}

function snapshot(): FortniteLiveSnapshot {
  return {
    mapImages: null,
    pois: [POI],
    news: [
      {
        id: "news:1",
        title: { de: "T DE", en: "T EN" },
        body: { de: "B DE", en: "B EN" },
        date: "2026-12-10T00:00:00.000Z",
      },
    ],
    playlists: [
      {
        id: "playlist:1",
        name: { de: "P DE", en: "P EN" },
        description: { de: "D DE", en: "D EN" },
        maxPlayers: 4,
        modes: ["BATTLE_ROYALE"] as FortnitePlaylistMode[],
      },
    ],
  };
}

function makeService(rightsOptions: {
  approvalStatus?: SourceApprovalStatus;
  commercialAllowed?: boolean;
  missing?: boolean;
  dbError?: boolean;
}, deletes: string[] = []): FortniteService {
  const service = new FortniteService(
    makeCache(deletes) as unknown as ConstructorParameters<
      typeof FortniteService
    >[0],
    makeRights(rightsOptions) as unknown as ConstructorParameters<
      typeof FortniteService
    >[1],
  );
  return service;
}

test("APPROVED + commercial_allowed=true => getMeta liefert LIVE mit Daten", async () => {
  const service = makeService({});
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "LIVE");
  assert.equal(meta.pois.length, 1);
  assert.equal(meta.news.length, 1);
  assert.equal(meta.playlists.length, 1);
});

test("PENDING => IN_DEVELOPMENT, keine Daten, Cache wird geräumt", async () => {
  const deletes: string[] = [];
  const service = makeService({ approvalStatus: "PENDING" }, deletes);
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.lastSyncedAt, null);
  assert.equal(meta.pois.length, 0);
  assert.equal(meta.news.length, 0);
  assert.equal(meta.playlists.length, 0);
  assert.equal(meta.mapImages, null);
  assert.ok(deletes.length >= 1, "stale cache entries must be deleted");
});

test("BLOCKED => gesperrt (fail-closed)", async () => {
  const service = makeService({ approvalStatus: "BLOCKED" });
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.pois.length, 0);
});

test("CONDITIONAL => gesperrt", async () => {
  const service = makeService({ approvalStatus: "CONDITIONAL" });
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.pois.length, 0);
});

test("APPROVED aber commercialAllowed=false => gesperrt", async () => {
  const service = makeService({ commercialAllowed: false });
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.pois.length, 0);
});

test("fehlender Registry-Eintrag (UNVERIFIED) => gesperrt", async () => {
  const service = makeService({ missing: true });
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.pois.length, 0);
});

test("Datenbankfehler => gesperrt (fail-closed)", async () => {
  const service = makeService({ dbError: true });
  service.publishSnapshot(snapshot());
  const meta = await service.getMeta();
  assert.equal(meta.status, "IN_DEVELOPMENT");
  assert.equal(meta.pois.length, 0);
});

test("gesperrte Quelle liefert keine widersprüchliche Quellen-Angabe", async () => {
  const service = makeService({ approvalStatus: "PENDING" });
  const meta = await service.getMeta();
  assert.equal(meta.source.commercialUseAllowed, false);
  assert.equal(meta.source.licenseReviewed, false);
  assert.equal(meta.source.sourceName, FORTNITE_SOURCE_METADATA.sourceName);
});
