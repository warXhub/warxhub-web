BEGIN;

CREATE SCHEMA IF NOT EXISTS game_cod;

CREATE TABLE game_cod.weapons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    weapon_class TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE game_cod.attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE game_cod.weapon_attachment_slots (
    weapon_id UUID NOT NULL REFERENCES game_cod.weapons(id),
    slot_key TEXT NOT NULL,
    attachment_id UUID NOT NULL REFERENCES game_cod.attachments(id),
    PRIMARY KEY (weapon_id, slot_key, attachment_id)
);

CREATE TABLE game_cod.patches (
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

CREATE TABLE game_cod.patch_weapon_impacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patch_id UUID NOT NULL REFERENCES game_cod.patches(id),
    weapon_id UUID NOT NULL REFERENCES game_cod.weapons(id),
    impact_type TEXT NOT NULL CHECK (impact_type IN ('BUFF', 'NERF', 'ADJUSTED')),
    summary JSONB NOT NULL,
    source_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (patch_id, weapon_id)
);

CREATE TABLE game_cod.patch_weapon_stat_changes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    impact_id UUID NOT NULL REFERENCES game_cod.patch_weapon_impacts(id) ON DELETE CASCADE,
    stat_key TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('UP', 'DOWN', 'CHANGED')),
    value_before NUMERIC,
    value_after NUMERIC,
    unit TEXT,
    qualitative_note JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE game_cod.builds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_user_id UUID NOT NULL,
    weapon_id UUID NOT NULL REFERENCES game_cod.weapons(id),
    slug TEXT UNIQUE,
    title TEXT NOT NULL,
    build_type TEXT NOT NULL CHECK (build_type IN ('EDITORIAL', 'CREATOR', 'COMMUNITY', 'PRIVATE')),
    mode TEXT NOT NULL CHECK (mode IN ('CASUAL', 'COMPETITIVE')),
    verified_patch_sequence BIGINT,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    pin_order SMALLINT,
    status TEXT NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_pinned_creator_rules CHECK (
        NOT is_pinned OR (
            build_type = 'CREATOR'
            AND status = 'PUBLISHED'
            AND pin_order IS NOT NULL
            AND pin_order BETWEEN 1 AND 5
        )
    ),
    CONSTRAINT chk_public_build_slug CHECK (
        status <> 'PUBLISHED'
        OR build_type NOT IN ('EDITORIAL', 'CREATOR')
        OR slug IS NOT NULL
    )
);

CREATE TABLE game_cod.build_attachments (
    build_id UUID NOT NULL REFERENCES game_cod.builds(id) ON DELETE CASCADE,
    slot_key TEXT NOT NULL,
    attachment_id UUID NOT NULL REFERENCES game_cod.attachments(id),
    PRIMARY KEY (build_id, slot_key),
    UNIQUE (build_id, attachment_id)
);

CREATE TABLE game_cod.maps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE game_cod.map_pois (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    map_id UUID NOT NULL REFERENCES game_cod.maps(id),
    category TEXT NOT NULL CHECK (category IN ('POI', 'BUNKER', 'CODE', 'KEYCARD', 'TACTIC')),
    title JSONB NOT NULL,
    description JSONB,
    geometry JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'PUBLISHED'
        CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    source_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_creator_pinned_builds
    ON game_cod.builds (owner_user_id, pin_order)
    WHERE is_pinned = true;
CREATE INDEX idx_patches_sequence_status
    ON game_cod.patches (sequence_number DESC, status);
CREATE INDEX idx_patch_weapon_impacts_weapon_patch
    ON game_cod.patch_weapon_impacts (weapon_id, patch_id);
CREATE INDEX idx_builds_weapon_status
    ON game_cod.builds (weapon_id, status);
CREATE INDEX idx_build_attachments_build_id
    ON game_cod.build_attachments (build_id);
CREATE INDEX idx_map_pois_map_category_status
    ON game_cod.map_pois (map_id, category, status);

COMMIT;
