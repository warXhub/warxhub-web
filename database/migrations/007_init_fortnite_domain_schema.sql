BEGIN;

CREATE SCHEMA IF NOT EXISTS game_fortnite;

CREATE TABLE IF NOT EXISTS game_fortnite.seasons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter INTEGER,
    season_number INTEGER,
    game_version TEXT NOT NULL UNIQUE,
    name TEXT,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    is_current BOOLEAN NOT NULL DEFAULT false,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS game_fortnite.game_modes (
    slug TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    category TEXT NOT NULL
        CHECK (category IN ('BATTLE_ROYALE', 'COMPETITIVE', 'CREATIVE', 'UEFN', 'OTHER')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_fortnite.weapons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    weapon_class TEXT NOT NULL,
    image_asset_id TEXT,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE game_fortnite.weapons
    ADD COLUMN IF NOT EXISTS slug TEXT,
    ADD COLUMN IF NOT EXISTS name TEXT,
    ADD COLUMN IF NOT EXISTS image_asset_id TEXT,
    ADD COLUMN IF NOT EXISTS source_id TEXT
        REFERENCES data_intel.data_sources (source_id),
    ADD COLUMN IF NOT EXISTS source_record_id TEXT,
    ADD COLUMN IF NOT EXISTS rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    ADD COLUMN IF NOT EXISTS first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE game_fortnite.weapons AS weapon
SET slug = COALESCE(item.slug, 'legacy-' || weapon.id::text),
    name = COALESCE(item.name, 'Legacy weapon ' || left(weapon.id::text, 8))
FROM game_fortnite.items AS item
WHERE item.id = weapon.item_id
  AND (weapon.slug IS NULL OR weapon.name IS NULL);

UPDATE game_fortnite.weapons
SET slug = 'legacy-' || id::text
WHERE slug IS NULL;

UPDATE game_fortnite.weapons
SET name = 'Legacy weapon ' || left(id::text, 8)
WHERE name IS NULL;

ALTER TABLE game_fortnite.weapons
    ALTER COLUMN slug SET NOT NULL,
    ALTER COLUMN name SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'weapons_slug_key'
          AND conrelid = 'game_fortnite.weapons'::regclass
    ) THEN
        ALTER TABLE game_fortnite.weapons
            ADD CONSTRAINT weapons_slug_key UNIQUE (slug);
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS game_fortnite.weapon_stats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    weapon_id UUID NOT NULL REFERENCES game_fortnite.weapons (id) ON DELETE CASCADE,
    season_id UUID REFERENCES game_fortnite.seasons (id),
    rarity TEXT NOT NULL,
    damage NUMERIC(8,2),
    fire_rate NUMERIC(8,2),
    magazine_size INTEGER,
    reload_time NUMERIC(8,2),
    dps NUMERIC(8,2),
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (damage IS NULL OR damage >= 0),
    CHECK (fire_rate IS NULL OR fire_rate >= 0),
    CHECK (magazine_size IS NULL OR magazine_size >= 0),
    CHECK (reload_time IS NULL OR reload_time >= 0),
    CHECK (dps IS NULL OR dps >= 0)
);

CREATE TABLE IF NOT EXISTS game_fortnite.weapon_mods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    slot_type TEXT NOT NULL,
    season_id UUID REFERENCES game_fortnite.seasons (id),
    effects JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (jsonb_typeof(effects) = 'object')
);

CREATE TABLE IF NOT EXISTS game_fortnite.maps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    game_mode_slug TEXT REFERENCES game_fortnite.game_modes (slug),
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_fortnite.map_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    map_id UUID NOT NULL REFERENCES game_fortnite.maps (id) ON DELETE CASCADE,
    season_id UUID REFERENCES game_fortnite.seasons (id),
    version_label TEXT NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT false,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (map_id, version_label)
);

CREATE TABLE IF NOT EXISTS game_fortnite.map_pois (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    map_version_id UUID NOT NULL
        REFERENCES game_fortnite.map_versions (id) ON DELETE CASCADE,
    poi_key TEXT NOT NULL,
    name TEXT NOT NULL,
    coord_x DOUBLE PRECISION NOT NULL,
    coord_y DOUBLE PRECISION NOT NULL,
    coord_z DOUBLE PRECISION,
    category TEXT NOT NULL DEFAULT 'NAMED_LOCATION',
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (map_version_id, poi_key)
);

CREATE TABLE IF NOT EXISTS game_fortnite.creative_islands (
    island_code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    creator_name TEXT,
    category TEXT,
    description TEXT,
    is_uefn BOOLEAN NOT NULL DEFAULT false,
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_fortnite.island_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    island_code TEXT NOT NULL
        REFERENCES game_fortnite.creative_islands (island_code) ON DELETE CASCADE,
    window_interval TEXT NOT NULL
        CHECK (window_interval IN ('10m', '1h', '24h', '7d')),
    measured_at TIMESTAMPTZ NOT NULL,
    plays BIGINT,
    unique_players BIGINT,
    peak_ccu INTEGER,
    minutes_played BIGINT,
    favorites BIGINT,
    recommends BIGINT,
    retention_d1 NUMERIC(5,2),
    retention_d7 NUMERIC(5,2),
    source_id TEXT REFERENCES data_intel.data_sources (source_id),
    source_record_id TEXT,
    rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
        CHECK (rights_status IN ('APPROVED', 'CONDITIONAL', 'UNVERIFIED', 'BLOCKED')),
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (plays IS NULL OR plays >= 0),
    CHECK (unique_players IS NULL OR unique_players >= 0),
    CHECK (peak_ccu IS NULL OR peak_ccu >= 0),
    CHECK (minutes_played IS NULL OR minutes_played >= 0),
    CHECK (favorites IS NULL OR favorites >= 0),
    CHECK (recommends IS NULL OR recommends >= 0),
    CHECK (retention_d1 IS NULL OR retention_d1 BETWEEN 0 AND 100),
    CHECK (retention_d7 IS NULL OR retention_d7 BETWEEN 0 AND 100)
);

CREATE INDEX IF NOT EXISTS idx_fortnite_seasons_source_id
    ON game_fortnite.seasons (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_seasons_rights_status
    ON game_fortnite.seasons (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_game_modes_source_id
    ON game_fortnite.game_modes (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_game_modes_rights_status
    ON game_fortnite.game_modes (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapons_source_id
    ON game_fortnite.weapons (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapons_rights_status
    ON game_fortnite.weapons (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapon_stats_source_id
    ON game_fortnite.weapon_stats (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapon_stats_rights_status
    ON game_fortnite.weapon_stats (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapon_stats_weapon_season
    ON game_fortnite.weapon_stats (weapon_id, season_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapon_mods_source_id
    ON game_fortnite.weapon_mods (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_weapon_mods_rights_status
    ON game_fortnite.weapon_mods (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_maps_source_id
    ON game_fortnite.maps (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_maps_rights_status
    ON game_fortnite.maps (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_versions_source_id
    ON game_fortnite.map_versions (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_versions_rights_status
    ON game_fortnite.map_versions (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_versions_map_id
    ON game_fortnite.map_versions (map_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_pois_source_id
    ON game_fortnite.map_pois (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_pois_rights_status
    ON game_fortnite.map_pois (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_map_pois_map_version_id
    ON game_fortnite.map_pois (map_version_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_creative_islands_source_id
    ON game_fortnite.creative_islands (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_creative_islands_rights_status
    ON game_fortnite.creative_islands (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_island_metrics_source_id
    ON game_fortnite.island_metrics (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_island_metrics_rights_status
    ON game_fortnite.island_metrics (rights_status);
CREATE INDEX IF NOT EXISTS idx_fortnite_island_metrics_island_measured
    ON game_fortnite.island_metrics (island_code, measured_at DESC);

COMMIT;
