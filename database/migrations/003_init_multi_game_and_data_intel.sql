BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS data_intel;
CREATE SCHEMA IF NOT EXISTS game_bf;
CREATE SCHEMA IF NOT EXISTS game_apex;
CREATE SCHEMA IF NOT EXISTS game_fortnite;

CREATE TABLE IF NOT EXISTS core.games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    schema_name TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'IN_DEVELOPMENT'
        CHECK (status IN ('ACTIVE', 'IN_DEVELOPMENT', 'PLANNED', 'DISABLED')),
    capabilities JSONB NOT NULL DEFAULT
        '{"hasLoadouts":false,"hasMaps":false,"hasPatchRadar":false,"hasLegends":false}'::jsonb,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_games_capabilities CHECK (
        jsonb_typeof(capabilities) = 'object'
        AND capabilities ?& ARRAY[
            'hasLoadouts',
            'hasMaps',
            'hasPatchRadar',
            'hasLegends'
        ]
        AND jsonb_typeof(capabilities -> 'hasLoadouts') = 'boolean'
        AND jsonb_typeof(capabilities -> 'hasMaps') = 'boolean'
        AND jsonb_typeof(capabilities -> 'hasPatchRadar') = 'boolean'
        AND jsonb_typeof(capabilities -> 'hasLegends') = 'boolean'
    )
);

INSERT INTO core.games
    (id, slug, name, schema_name, status, capabilities, sort_order)
VALUES
    (
        '00000000-0000-4000-8000-000000000101',
        'warzone',
        'Call of Duty: Warzone',
        'game_cod',
        'ACTIVE',
        '{"hasLoadouts":true,"hasMaps":true,"hasPatchRadar":true,"hasLegends":false}'::jsonb,
        1
    ),
    (
        '00000000-0000-4000-8000-000000000102',
        'bf6',
        'Battlefield 6',
        'game_bf',
        'IN_DEVELOPMENT',
        '{"hasLoadouts":true,"hasMaps":true,"hasPatchRadar":true,"hasLegends":false}'::jsonb,
        2
    ),
    (
        '00000000-0000-4000-8000-000000000103',
        'apex',
        'Apex Legends',
        'game_apex',
        'IN_DEVELOPMENT',
        '{"hasLoadouts":true,"hasMaps":true,"hasPatchRadar":true,"hasLegends":true}'::jsonb,
        3
    ),
    (
        '00000000-0000-4000-8000-000000000104',
        'fortnite',
        'Fortnite',
        'game_fortnite',
        'IN_DEVELOPMENT',
        '{"hasLoadouts":true,"hasMaps":true,"hasPatchRadar":true,"hasLegends":false}'::jsonb,
        4
    )
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS data_intel.sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    source_type TEXT NOT NULL
        CHECK (source_type IN ('OFFICIAL_API', 'OFFICIAL_PATCH_NOTES', 'LICENSED_DATABASE', 'MANUAL', 'OTHER')),
    base_url TEXT,
    license_type TEXT NOT NULL,
    commercial_use_allowed BOOLEAN NOT NULL DEFAULT false,
    license_review_status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (license_review_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    license_reviewed_at TIMESTAMPTZ,
    fetch_interval_minutes INTEGER NOT NULL CHECK (fetch_interval_minutes > 0),
    status TEXT NOT NULL DEFAULT 'PAUSED'
        CHECK (status IN ('ACTIVE', 'PAUSED', 'DISABLED')),
    configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (
        NOT commercial_use_allowed
        OR (license_review_status = 'APPROVED' AND license_reviewed_at IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS data_intel.ingestion_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    records_seen INTEGER NOT NULL DEFAULT 0 CHECK (records_seen >= 0),
    records_imported INTEGER NOT NULL DEFAULT 0 CHECK (records_imported >= 0),
    error_details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at)
);

CREATE TABLE IF NOT EXISTS data_intel.raw_imports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    ingestion_run_id UUID REFERENCES data_intel.ingestion_runs(id),
    external_id TEXT,
    source_url TEXT,
    content_hash TEXT NOT NULL,
    raw_payload JSONB NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source_id, content_hash)
);

CREATE TABLE IF NOT EXISTS data_intel.normalized_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES core.games(id),
    source_id UUID NOT NULL REFERENCES data_intel.sources(id),
    raw_import_id UUID REFERENCES data_intel.raw_imports(id),
    record_type TEXT NOT NULL,
    external_id TEXT,
    normalized_data JSONB NOT NULL,
    quality_status TEXT NOT NULL
        CHECK (quality_status IN (
            'SOURCE_CONFIRMED',
            'MULTI_SOURCE_CONFIRMED',
            'AI_ESTIMATE',
            'EDITORIAL_APPROVED'
        )),
    source_sequence_number BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_intel.change_proposals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES core.games(id),
    normalized_record_id UUID REFERENCES data_intel.normalized_records(id),
    record_type TEXT NOT NULL,
    proposal_type TEXT NOT NULL CHECK (proposal_type IN ('CREATE', 'UPDATE', 'REMOVE')),
    current_data JSONB,
    proposed_data JSONB NOT NULL,
    summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'PENDING_REVIEW'
        CHECK (status IN ('PENDING_REVIEW', 'APPROVED', 'REJECTED', 'PUBLISHED', 'WITHDRAWN')),
    proposed_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_intel.ai_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    change_proposal_id UUID NOT NULL REFERENCES data_intel.change_proposals(id),
    model_name TEXT NOT NULL,
    model_version TEXT,
    analysis JSONB NOT NULL,
    confidence_score NUMERIC(5, 4) NOT NULL
        CHECK (confidence_score >= 0 AND confidence_score <= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS data_intel.review_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    change_proposal_id UUID NOT NULL REFERENCES data_intel.change_proposals(id),
    decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
    reviewer_user_id UUID NOT NULL,
    reviewer_role TEXT NOT NULL CHECK (reviewer_role IN ('EDITOR', 'ADMIN')),
    rationale TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (id, change_proposal_id, decision)
);

CREATE TABLE IF NOT EXISTS data_intel.publication_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    change_proposal_id UUID NOT NULL,
    review_decision_id UUID NOT NULL,
    review_decision TEXT NOT NULL DEFAULT 'APPROVED'
        CHECK (review_decision = 'APPROVED'),
    published_by UUID NOT NULL,
    target_schema TEXT NOT NULL,
    target_table TEXT NOT NULL,
    published_record_id UUID,
    payload_hash TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (review_decision_id, change_proposal_id, review_decision)
        REFERENCES data_intel.review_decisions (id, change_proposal_id, decision)
);

CREATE INDEX IF NOT EXISTS idx_games_status_sort
    ON core.games (status, sort_order);
CREATE INDEX IF NOT EXISTS idx_sources_status_license
    ON data_intel.sources (status, license_review_status);
CREATE INDEX IF NOT EXISTS idx_ingestion_runs_source_started
    ON data_intel.ingestion_runs (source_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_imports_source_imported
    ON data_intel.raw_imports (source_id, imported_at DESC);
CREATE INDEX IF NOT EXISTS idx_normalized_records_game_quality
    ON data_intel.normalized_records (game_id, quality_status);
CREATE INDEX IF NOT EXISTS idx_change_proposals_status_created
    ON data_intel.change_proposals (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_analyses_proposal_created
    ON data_intel.ai_analyses (change_proposal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_review_decisions_proposal_created
    ON data_intel.review_decisions (change_proposal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_publication_logs_published_at
    ON data_intel.publication_logs (published_at DESC);

CREATE TABLE IF NOT EXISTS game_bf.patches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_label TEXT NOT NULL,
    sequence_number BIGINT NOT NULL UNIQUE,
    published_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED')),
    source_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS game_bf.weapons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    weapon_class TEXT NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_bf.gadgets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_bf.curated_loadouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    weapon_id UUID NOT NULL REFERENCES game_bf.weapons(id),
    title TEXT NOT NULL,
    mode TEXT NOT NULL,
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
    verified_patch_sequence BIGINT,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_apex.patches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_label TEXT NOT NULL,
    sequence_number BIGINT NOT NULL UNIQUE,
    published_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED')),
    source_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS game_apex.legends (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    class_name TEXT,
    abilities JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_apex.weapons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    weapon_class TEXT NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_apex.curated_setups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    legend_id UUID REFERENCES game_apex.legends(id),
    weapon_id UUID REFERENCES game_apex.weapons(id),
    title TEXT NOT NULL,
    mode TEXT NOT NULL,
    setup_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    verified_patch_sequence BIGINT,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (legend_id IS NOT NULL OR weapon_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS game_fortnite.patches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    version_label TEXT NOT NULL,
    sequence_number BIGINT NOT NULL UNIQUE,
    published_at TIMESTAMPTZ,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED')),
    source_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS game_fortnite.items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    item_type TEXT NOT NULL,
    rarity TEXT,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_fortnite.weapons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL UNIQUE REFERENCES game_fortnite.items(id),
    weapon_class TEXT NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_fortnite.curated_loadouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    game_mode TEXT NOT NULL,
    weapon_id UUID REFERENCES game_fortnite.weapons(id),
    loadout_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    verified_patch_sequence BIGINT,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bf_patches_sequence_status
    ON game_bf.patches (sequence_number DESC, status);
CREATE INDEX IF NOT EXISTS idx_bf_loadouts_weapon_status
    ON game_bf.curated_loadouts (weapon_id, status);
CREATE INDEX IF NOT EXISTS idx_apex_patches_sequence_status
    ON game_apex.patches (sequence_number DESC, status);
CREATE INDEX IF NOT EXISTS idx_apex_setups_status
    ON game_apex.curated_setups (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_fortnite_patches_sequence_status
    ON game_fortnite.patches (sequence_number DESC, status);
CREATE INDEX IF NOT EXISTS idx_fortnite_loadouts_status
    ON game_fortnite.curated_loadouts (status, updated_at DESC);

COMMIT;
