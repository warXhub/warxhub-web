BEGIN;

CREATE SCHEMA IF NOT EXISTS data_intel;

CREATE TABLE IF NOT EXISTS data_intel.data_sources (
    source_id TEXT PRIMARY KEY,
    provider_name TEXT NOT NULL,
    source_url TEXT NOT NULL,
    api_endpoint TEXT,
    license_type TEXT NOT NULL,
    commercial_allowed BOOLEAN NOT NULL DEFAULT false,
    storage_allowed BOOLEAN NOT NULL DEFAULT false,
    redistribution_allowed BOOLEAN NOT NULL DEFAULT false,
    image_hosting_allowed BOOLEAN NOT NULL DEFAULT false,
    attribution_required BOOLEAN NOT NULL DEFAULT true,
    derivative_allowed BOOLEAN NOT NULL DEFAULT false,
    retention_limit_hours INTEGER,
    evidence_url TEXT,
    verified_at TIMESTAMPTZ,
    approval_status TEXT NOT NULL
        CHECK (approval_status IN ('APPROVED', 'CONDITIONAL', 'PENDING', 'BLOCKED')),
    game_rights_cleared BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (retention_limit_hours IS NULL OR retention_limit_hours > 0)
);

INSERT INTO data_intel.data_sources (
    source_id,
    provider_name,
    source_url,
    api_endpoint,
    license_type,
    commercial_allowed,
    storage_allowed,
    redistribution_allowed,
    image_hosting_allowed,
    attribution_required,
    derivative_allowed,
    retention_limit_hours,
    evidence_url,
    verified_at,
    approval_status,
    game_rights_cleared,
    notes
)
VALUES
    (
        'epic_fortnite_data_api',
        'Epic Games',
        'https://www.epicgames.com/fortnite/',
        NULL,
        'Epic Games terms',
        true,
        true,
        false,
        false,
        true,
        true,
        NULL,
        'https://www.epicgames.com/site/en-US/tos',
        NULL,
        'APPROVED',
        true,
        'Initial rights-matrix seed; keep game-content rights separate from API-data rights.'
    ),
    (
        'api_fortnite_com',
        'Epic Games',
        'https://api.fortnite.com/',
        NULL,
        'Epic Games developer terms',
        true,
        false,
        false,
        false,
        true,
        true,
        NULL,
        'https://dev.epicgames.com/docs/fortnite',
        NULL,
        'CONDITIONAL',
        false,
        'Initial rights-matrix seed; storage and redistribution remain disabled.'
    ),
    (
        'fortnite_api_com',
        'Fortnite-API.com',
        'https://fortnite-api.com/',
        'https://fortnite-api.com/v1/map',
        'Public API Metadata',
        false,
        false,
        false,
        false,
        true,
        false,
        NULL,
        'https://fortnite-api.com/',
        NULL,
        'PENDING',
        false,
        'Initial rights-matrix seed; pending documented license and game-rights review.'
    )
ON CONFLICT (source_id) DO NOTHING;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'data_intel'
          AND table_name = 'auto_pipeline_entries'
          AND column_name = 'source_id'
          AND data_type = 'uuid'
    ) AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'data_intel'
          AND table_name = 'auto_pipeline_entries'
          AND column_name = 'legacy_source_id'
    ) THEN
        ALTER TABLE data_intel.auto_pipeline_entries
            RENAME COLUMN source_id TO legacy_source_id;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'game_fortnite'
          AND table_name = 'auto_published_records'
          AND column_name = 'source_id'
          AND data_type = 'uuid'
    ) AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'game_fortnite'
          AND table_name = 'auto_published_records'
          AND column_name = 'legacy_source_id'
    ) THEN
        ALTER TABLE game_fortnite.auto_published_records
            RENAME COLUMN source_id TO legacy_source_id;
    END IF;
END
$$;

ALTER TABLE data_intel.auto_pipeline_entries
    ADD COLUMN IF NOT EXISTS source_id TEXT,
    ADD COLUMN IF NOT EXISTS rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED';

ALTER TABLE game_fortnite.auto_published_records
    ADD COLUMN IF NOT EXISTS source_id TEXT,
    ADD COLUMN IF NOT EXISTS rights_status TEXT NOT NULL DEFAULT 'UNVERIFIED';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_auto_pipeline_entries_data_source'
          AND conrelid = 'data_intel.auto_pipeline_entries'::regclass
    ) THEN
        ALTER TABLE data_intel.auto_pipeline_entries
            ADD CONSTRAINT fk_auto_pipeline_entries_data_source
            FOREIGN KEY (source_id)
            REFERENCES data_intel.data_sources (source_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_fortnite_auto_published_data_source'
          AND conrelid = 'game_fortnite.auto_published_records'::regclass
    ) THEN
        ALTER TABLE game_fortnite.auto_published_records
            ADD CONSTRAINT fk_fortnite_auto_published_data_source
            FOREIGN KEY (source_id)
            REFERENCES data_intel.data_sources (source_id);
    END IF;
END
$$;

UPDATE data_intel.auto_pipeline_entries AS entry
SET source_id = 'fortnite_api_com'
FROM data_intel.sources AS legacy_source
WHERE entry.legacy_source_id = legacy_source.id
  AND entry.game_slug = 'fortnite'
  AND legacy_source.slug = 'fortnite-api-public-json'
  AND entry.source_id IS NULL;

UPDATE game_fortnite.auto_published_records AS record
SET source_id = 'fortnite_api_com'
FROM data_intel.sources AS legacy_source
WHERE record.legacy_source_id = legacy_source.id
  AND legacy_source.slug = 'fortnite-api-public-json'
  AND record.source_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_auto_pipeline_entries_rights_source
    ON data_intel.auto_pipeline_entries (source_id);
CREATE INDEX IF NOT EXISTS idx_fortnite_auto_published_rights_source
    ON game_fortnite.auto_published_records (source_id);

COMMIT;
