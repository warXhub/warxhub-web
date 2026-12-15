import { FortniteIslandMapService } from "../src/modules/fortnite/fortnite-island-map.service";
import type {
  FortniteMapProvider,
  FortniteMapProviderSnapshot,
} from "../src/modules/fortnite/fortnite-map.provider";
import { parsePngSize } from "../src/modules/fortnite/fortnite-map.provider";
import type { SourceRightsRecord } from "../src/modules/data-intel/source-rights.service";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { ForbiddenException } = require("@nestjs/common");

type ConfigValues = Record<string, string | undefined>;

function config(values: ConfigValues) {
  return {
    get: (key: string) => values[key],
  } as unknown as ConstructorParameters<typeof FortniteIslandMapService>[1];
}

function sourceRecord(
  overrides: Partial<SourceRightsRecord> = {},
): SourceRightsRecord {
  return {
    sourceId: "fortnite_api_com",
    providerName: "fortnite-api.com",
    sourceUrl: "https://fortnite-api.com",
    apiEndpoint: "https://fortnite-api.com/v2",
    licenseType: "unknown",
    commercialAllowed: true,
    storageAllowed: false,
    redistributionAllowed: true,
    imageHostingAllowed: true,
    attributionRequired: true,
    derivativeAllowed: false,
    retentionLimitHours: null,
    evidenceUrl: null,
    verifiedAt: "2025-01-01T00:00:00.000Z",
    approvalStatus: "APPROVED",
    gameRightsCleared: true,
    notes: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function makeRights(options: {
  liveDisplay?: "allow" | "deny";
  images?: "allow" | "deny";
  record?: SourceRightsRecord;
}) {
  const calls: string[] = [];
  const service = {
    assertSourceActionAllowed: (sourceId: string, action: string) => {
      calls.push(`${sourceId}:${action}`);
      if (action === "LIVE_DISPLAY" && options.liveDisplay === "deny") {
        return Promise.reject(new ForbiddenException("blocked"));
      }
      if (action === "HOST_IMAGES" && options.images === "deny") {
        return Promise.reject(new ForbiddenException("blocked"));
      }
      return Promise.resolve(options.record ?? sourceRecord());
    },
  };
  return { service, calls };
}

function snapshot(): FortniteMapProviderSnapshot {
  return {
    sourceId: "fortnite_api_com",
    sourceName: "fortnite-api.com",
    season: "30.10",
    attribution: "Kartendaten: fortnite-api.com",
    imageBlankUrl: "https://cdn.example/map-blank.png",
    imagePoisUrl: "https://cdn.example/map-pois.png",
    imageWidth: 4096,
    imageHeight: 4096,
    worldBounds: { minX: 0, maxX: 100, minY: 0, maxY: 200 },
    pois: [
      { id: "a", name: "Alpha", category: "NAMED_LOCATION", x: 0, y: 0 },
      { id: "b", name: "Beta", category: "NAMED_LOCATION", x: 100, y: 200 },
    ],
  };
}

function makeProvider(
  options: { fail?: boolean; calls?: { count: number } } = {},
) {
  const provider: FortniteMapProvider = {
    sourceId: "fortnite_api_com",
    fetchIslandMap: () => {
      if (options.calls) {
        options.calls.count += 1;
      }
      if (options.fail) {
        return Promise.reject(new Error("upstream down"));
      }
      return Promise.resolve(snapshot());
    },
    fetchMapImage: () => Promise.reject(new Error("not used in this spec")),
  };
  return provider;
}

function makeService(options: {
  config: ConfigValues;
  liveDisplay?: "allow" | "deny";
  images?: "allow" | "deny";
  provider?: FortniteMapProvider;
  record?: SourceRightsRecord;
}) {
  const rights = makeRights({
    liveDisplay: options.liveDisplay,
    images: options.images,
    record: options.record,
  });
  const service = new FortniteIslandMapService(
    options.provider ?? makeProvider(),
    config(options.config),
    rights.service as never,
  );
  return { service, calls: rights.calls };
}

test("PENDING source is blocked even with public switch enabled; provider is never called", async () => {
  const calls = { count: 0 };
  const { service, calls: rightCalls } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "true" },
    liveDisplay: "deny",
    provider: makeProvider({ calls }),
  });

  const response = await service.getIslandMap();

  assert.equal(response.status, "RIGHTS_NOT_CLEARED");
  assert.equal(response.messageCode, "RIGHTS_NOT_CLEARED");
  assert.equal(response.data, null);
  assert.equal(response.cache.cachedAt, null);
  assert.equal(calls.count, 0);
  assert.equal(rightCalls.some((c) => c.endsWith("HOST_IMAGES")), false);
});

test("cleared rights but disabled release switch returns PUBLIC_DISABLED without data", async () => {
  const calls = { count: 0 };
  const { service } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "false" },
    provider: makeProvider({ calls }),
  });

  const response = await service.getIslandMap();

  assert.equal(response.status, "PUBLIC_DISABLED");
  assert.equal(response.messageCode, "PUBLIC_RELEASE_DISABLED");
  assert.equal(response.data, null);
  assert.equal(calls.count, 0);
});

test("release switched on but HOST_IMAGES denied: POIs only, no image URLs", async () => {
  const { service } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "true" },
    images: "deny",
  });

  const response = await service.getIslandMap();

  assert.equal(response.status, "LIVE");
  if (!response.data) {
    throw new Error("expected island map data");
  }
  assert.equal(response.data.imageBlankUrl, null);
  assert.equal(response.data.imagePoisUrl, null);
  assert.equal(response.data.imageWidth, null);
  assert.equal(response.data.imageHeight, null);
  assert.equal(response.data.pois.length, 2);
  assert.equal(response.data.pois[0].x, 0);
  assert.equal(response.data.pois[1].x, 1);
  assert.equal(response.data.pois[1].y, 1);
  assert.equal(response.rights.imageHostingAllowed, false);
});

test("release switched on and images cleared: real map URLs and season are delivered", async () => {
  const { service } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "true" },
  });

  const response = await service.getIslandMap();

  assert.equal(response.status, "LIVE");
  if (!response.data) {
    throw new Error("expected island map data");
  }
  assert.equal(
    response.data.imageBlankUrl,
    "https://cdn.example/map-blank.png",
  );
  assert.equal(response.data.imagePoisUrl, "https://cdn.example/map-pois.png");
  assert.equal(response.data.season, "30.10");
  assert.equal(response.data.attribution, "Kartendaten: fortnite-api.com");
  assert.equal(response.rights.imageHostingAllowed, true);
  assert.ok(response.cache.cachedAt);
});

test("provider failure returns UPSTREAM_UNAVAILABLE and writes no cache", async () => {
  const { service } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "true" },
    provider: makeProvider({ fail: true }),
  });

  const first = await service.getIslandMap();
  const second = await service.getIslandMap();

  assert.equal(first.status, "UPSTREAM_UNAVAILABLE");
  assert.equal(first.messageCode, "MAP_PROVIDER_UNAVAILABLE");
  assert.equal(first.data, null);
  assert.equal(second.status, "UPSTREAM_UNAVAILABLE");
});

test("configured map version is used when the provider omits a season", async () => {
  const provider = makeProvider();
  provider.fetchIslandMap = async () => ({ ...snapshot(), season: null });
  const { service } = makeService({
    config: {
      FORTNITE_MAP_PUBLIC_ENABLED: "true",
      FORTNITE_MAP_VERSION: "31.00",
    },
    provider,
  });

  const response = await service.getIslandMap();


test("parsePngSize reads real PNG dimensions and rejects foreign buffers", () => {
  const png = Buffer.alloc(33);
  Buffer.from("89504e470d0a1a0a", "hex").copy(png, 0);
  png.writeUInt32BE(2048, 16);
  png.writeUInt32BE(2048, 20);

  assert.deepEqual(parsePngSize(new Uint8Array(png)), {
    width: 2048,
    height: 2048,
  });
  assert.equal(parsePngSize(new Uint8Array(Buffer.from("not-a-png-at-all"))), null);
  assert.equal(parsePngSize(new Uint8Array(png.subarray(0, 10))), null);
});

test("world bounds are forwarded from the provider snapshot", async () => {
  const { service } = makeService({
    config: { FORTNITE_MAP_PUBLIC_ENABLED: "true" },
  });

  const response = await service.getIslandMap();

  assert.equal(response.status, "LIVE");
  assert.deepEqual(response.data?.worldBounds, {
    minX: 0,
    maxX: 100,
    minY: 0,
    maxY: 200,
  });
});

  assert.equal(response.status, "LIVE");
  assert.equal(response.data?.season, "31.00");
});


