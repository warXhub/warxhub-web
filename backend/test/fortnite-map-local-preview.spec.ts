import {
  canServeLocalPreview,
  isAllowedMapImageUrl,
  isLocalAddress,
} from "../src/modules/fortnite/fortnite-map-local-preview";
import { FortniteIslandMapService } from "../src/modules/fortnite/fortnite-island-map.service";
import type {
  FortniteMapProvider,
  FortniteMapProviderSnapshot,
} from "../src/modules/fortnite/fortnite-map.provider";

const assert = require("node:assert/strict");
const { test } = require("node:test");

function snapshot(): FortniteMapProviderSnapshot {
  return {
    sourceId: "fortnite_api_com",
    sourceName: "fortnite-api.com",
    season: null,
    attribution: "Kartendaten: fortnite-api.com",
    imageBlankUrl: "https://fortnite-api.com/images/map.png",
    imagePoisUrl: "https://fortnite-api.com/images/map_de.png",
    imageWidth: 2048,
    imageHeight: 2048,
    worldBounds: { minX: 0, maxX: 100, minY: 0, maxY: 200 },
    pois: [
      { id: "a", name: "Alpha", category: "NAMED_LOCATION", x: 0, y: 0 },
      { id: "b", name: "Beta", category: "NAMED_LOCATION", x: 100, y: 200 },
    ],
  };
}

test("local preview requires dev env, explicit flag and loopback request", () => {
  const base = { nodeEnv: "development", previewFlag: "true", isLocalRequest: true };
  assert.equal(canServeLocalPreview(base), true);
  assert.equal(canServeLocalPreview({ ...base, nodeEnv: "production" }), false);
  assert.equal(canServeLocalPreview({ ...base, nodeEnv: undefined }), false);
  assert.equal(canServeLocalPreview({ ...base, previewFlag: "false" }), false);
  assert.equal(canServeLocalPreview({ ...base, previewFlag: undefined }), false);
  assert.equal(canServeLocalPreview({ ...base, isLocalRequest: false }), false);
});

test("loopback detection rejects public addresses", () => {
  for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost", "0:0:0:0:0:0:0:1"]) {
    assert.equal(isLocalAddress(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "10.0.0.5", "203.0.113.9", undefined, ""]) {
    assert.equal(isLocalAddress(ip), false, String(ip));
  }
});

test("image proxy only accepts https provider-hosted URLs", () => {
  assert.equal(isAllowedMapImageUrl("https://fortnite-api.com/images/map.png"), true);
  assert.equal(isAllowedMapImageUrl("https://cdn.fortnite-api.com/x.png"), true);
  assert.equal(isAllowedMapImageUrl("http://fortnite-api.com/images/map.png"), false);
  assert.equal(isAllowedMapImageUrl("https://evil.example/map.png"), false);
  assert.equal(isAllowedMapImageUrl("https://fortnite-api.com.evil.example/x.png"), false);
  assert.equal(isAllowedMapImageUrl("https://user:pass@fortnite-api.com/x.png"), false);
  assert.equal(isAllowedMapImageUrl("not a url"), false);
});

test("local preview returns real provider data with proxied variants and no season invention", async () => {
  const provider: FortniteMapProvider = {
    sourceId: "fortnite_api_com",
    fetchIslandMap: () => Promise.resolve(snapshot()),
    fetchMapImage: () => Promise.reject(new Error("not used")),
  };
  const service = new FortniteIslandMapService(
    provider,
    { get: (key: string) => (key === "FORTNITE_MAP_VERSION" ? "31.10" : undefined) } as never,
    {} as never,
  );

  const preview = await service.getLocalPreview();

  assert.equal(preview.status, "LOCAL_PREVIEW");
  assert.equal(preview.mode, "LOCAL_DEV_ONLY");
  assert.equal(preview.publicDelivery, false);
  assert.equal(preview.season, "31.10");
  assert.equal(preview.imageWidth, 2048);
  assert.deepEqual(preview.worldBounds, { minX: 0, maxX: 100, minY: 0, maxY: 200 });
  assert.equal(preview.variants.de, "/dev/fortnite/island-map/image?variant=de");
  assert.equal(preview.variants.blank, "/dev/fortnite/island-map/image?variant=blank");
  assert.equal(preview.pois.length, 2);
  assert.equal(preview.pois[0].x, 0);
  assert.equal(preview.pois[1].x, 1);
  assert.equal(preview.pois[1].y, 1);
  assert.equal(preview.pois[0].rawX, 0);
});