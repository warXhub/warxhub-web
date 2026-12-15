import { test } from "node:test";
import * as assert from "node:assert/strict";
import { ForbiddenException } from "@nestjs/common";
import { ApiFortniteLiveService } from "../src/modules/data-intel/connectors/api-fortnite-live.service";

interface CacheEntry {
  value: { status: string; data: unknown };
  cachedAt: string;
  expiresAt: string;
}

function makeService(options: {
  allowRights: boolean;
  configured?: boolean;
  weapons?: readonly unknown[];
  mapPois?: readonly unknown[];
}) {
  const store = new Map<string, CacheEntry>();
  const writes: string[] = [];

  const configService = { get: () => undefined };
  const connector = {
    isConfigured: () => options.configured ?? true,
    fetchWeapons: async () => options.weapons ?? [],
    fetchMap: async () => ({
      mode: "br",
      worldBounds: null,
      imageDimensions: null,
      pois: options.mapPois ?? [],
    }),
  };
  const sourceRightsService = {
    assertSourceActionAllowed: async () => {
      if (!options.allowRights) {
        throw new ForbiddenException("rights denied");
      }
      return { sourceId: "api_fortnite_com", approvalStatus: "APPROVED" };
    },
  };
  const liveCacheService = {
    get: (key: string) => store.get(key) ?? null,
    set: (key: string, value: CacheEntry["value"], ttlSeconds: number) => {
      writes.push(key);
      const now = Date.now();
      store.set(key, {
        value,
        cachedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
      });
    },
    delete: (key: string) => store.delete(key),
  };

  type Args = ConstructorParameters<typeof ApiFortniteLiveService>;
  const service = new ApiFortniteLiveService(
    configService as unknown as Args[0],
    connector as unknown as Args[1],
    sourceRightsService as unknown as Args[2],
    liveCacheService as unknown as Args[3],
    {} as unknown as Args[4],
    {} as unknown as Args[5],
  );
  return { service, writes };
}

test("Live-Endpunkte: gesperrte Rechte liefern UNAVAILABLE/RIGHTS_NOT_CLEARED und schreiben keinen Cache", async () => {
  const { service, writes } = makeService({ allowRights: false });
  const response = await service.getWeapons({});

  assert.equal(response.status, "UNAVAILABLE");
  assert.equal(response.messageCode, "RIGHTS_NOT_CLEARED");
  assert.equal(response.unavailable, true);
  assert.equal(response.tierLocked, false);
  assert.deepEqual(response.data, []);
  assert.equal(writes.length, 0, "blocked response must not be cached");
});

test("Live-Endpunkte: Rechtefreigabe erlaubt LIVE-Antwort mit Cache", async () => {
  const { service, writes } = makeService({
    allowRights: true,
    weapons: [{ id: "w1", name: "Test Weapon" }],
  });
  const response = await service.getWeapons({});

  assert.equal(response.status, "LIVE");
  assert.equal(response.messageCode, null);
  assert.equal(response.data.length, 1);
  assert.ok(writes.length >= 1, "live data may use the volatile display cache");
});

test("Map-Endpunkt: gesperrte Rechte liefern kontrolliertes Blocked-Payload ohne Fallback", async () => {
  const { service, writes } = makeService({
    allowRights: false,
    mapPois: [{ id: "poi-1", name: "POI", x: 1, y: 2, category: "POI" }],
  });
  const response = await service.getMap("br");

  assert.equal(response.status, "UNAVAILABLE");
  assert.equal(response.messageCode, "RIGHTS_NOT_CLEARED");
  assert.deepEqual(response.data.pois, []);
  assert.equal(writes.length, 0);
});
