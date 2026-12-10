CREATE TABLE IF NOT EXISTS data_intel.auto_sync_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_slug TEXT NOT NULL
        CHECK (game_slug IN ('warzone', 'bf6', 'apex', 'fortnite')),
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    status TEXT NOT NULL
        CHECK (status IN ('RUNNING', 'SUCCEEDED', 'PARTIAL', 'FAILED', 'NOT_CONFIGURED')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    records_seen INTEGER NOT NULL DEFAULT 0 CHECK (records_seen >= 0),
    auto_published_count INTEGER NOT NULL DEFAULT 0 CHECK (auto_published_count >= 0),
    quarantined_count INTEGER NOT NULL DEFAULT 0 CHECK (quarantined_count >= 0),
    error_details JSONB,
    CHECK (completed_at IS NULL OR completed_at >= started_at)
);

CREATE TABLE IF NOT EXISTS data_intel.auto_pipeline_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID NOT NULL REFERENCES data_intel.auto_sync_runs(id),
    game_slug TEXT NOT NULL
        CHECK (game_slug IN ('warzone', 'bf6', 'apex', 'fortnite')),
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    external_id TEXT NOT NULL,
    record_type TEXT NOT NULL
        CHECK (record_type IN ('WEAPON', 'ATTACHMENT', 'PATCH_NOTE', 'INVALID')),
    entity_name TEXT NOT NULL,
    outcome TEXT NOT NULL CHECK (outcome IN ('AUTO_PUBLISHED', 'QUARANTINE')),
    normalized_data JSONB NOT NULL,
    quarantine_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        (outcome = 'AUTO_PUBLISHED' AND quarantine_reason IS NULL)
        OR (outcome = 'QUARANTINE' AND quarantine_reason IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS game_cod.auto_published_records (
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    external_id TEXT NOT NULL,
    record_type TEXT NOT NULL
        CHECK (record_type IN ('WEAPON', 'ATTACHMENT', 'PATCH_NOTE')),
    entity_name TEXT NOT NULL,
    normalized_data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (source_id, external_id)
);

CREATE TABLE IF NOT EXISTS game_bf.auto_published_records (
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    external_id TEXT NOT NULL,
    record_type TEXT NOT NULL
        CHECK (record_type IN ('WEAPON', 'ATTACHMENT', 'PATCH_NOTE')),
    entity_name TEXT NOT NULL,
    normalized_data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (source_id, external_id)
);

CREATE TABLE IF NOT EXISTS game_apex.auto_published_records (
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    external_id TEXT NOT NULL,
    record_type TEXT NOT NULL
        CHECK (record_type IN ('WEAPON', 'ATTACHMENT', 'PATCH_NOTE')),
    entity_name TEXT NOT NULL,
    normalized_data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (source_id, external_id)
);

CREATE TABLE IF NOT EXISTS game_fortnite.auto_published_records (
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    external_id TEXT NOT NULL,
    record_type TEXT NOT NULL
        CHECK (record_type IN ('WEAPON', 'ATTACHMENT', 'PATCH_NOTE')),
    entity_name TEXT NOT NULL,
    normalized_data JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (source_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_auto_sync_runs_game_completed
    ON data_intel.auto_sync_runs (game_slug, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_auto_pipeline_entries_outcome_created
    ON data_intel.auto_pipeline_entries (outcome, created_at DESC);
