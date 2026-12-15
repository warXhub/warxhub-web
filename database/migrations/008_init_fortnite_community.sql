-- 008: Fortnite community (profiles, builds, ratings, comments, favorites, reports,
--      password resets, email verification)
-- NOT executed automatically. Apply manually after review:
--   psql "$DATABASE_URL" -f database/migrations/008_init_fortnite_community.sql
--
-- Idempotent for first-time objects (CREATE TABLE/INDEX IF NOT EXISTS).
-- NOTE: CREATE TABLE IF NOT EXISTS does not add columns to existing tables; any
-- future schema change must ship as its own numbered migration.
--
-- Rollback (manual, only on a NON-production database, in this order):
--   DROP TABLE IF EXISTS community_reports, community_comments, community_favorites,
--     community_ratings, community_email_verifications, community_password_resets,
--     community_sessions, community_builds, community_profiles CASCADE;
-- (children first; CASCADE covers remaining FKs)
--
-- Tables live in the default schema (public) on purpose: 001-007 use dedicated
-- schemas, and the community tables reference no game/intel table, so no
-- cross-schema dependency exists.

CREATE TABLE IF NOT EXISTS community_profiles (
  id                uuid PRIMARY KEY,
  handle            text NOT NULL,
  email             text NOT NULL,
  password_hash     text NOT NULL,
  role              text NOT NULL DEFAULT 'user'
                      CHECK (role IN ('user', 'admin')),
  display_name      text NOT NULL,
  bio               text NOT NULL DEFAULT '',
  email_verified_at timestamptz,
  deleted_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_profiles_handle_key UNIQUE (handle),
  CONSTRAINT community_profiles_handle_format CHECK (handle ~ '^[a-z0-9_]{3,24}$')
);

-- Expression uniqueness requires a unique INDEX; a table constraint cannot use lower().
CREATE UNIQUE INDEX IF NOT EXISTS community_profiles_email_lower_idx
  ON community_profiles (lower(email));

CREATE INDEX IF NOT EXISTS community_profiles_admin_idx
  ON community_profiles (role) WHERE role = 'admin';

CREATE TABLE IF NOT EXISTS community_sessions (
  token_hash   text PRIMARY KEY,
  profile_id   uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  user_agent   text,
  ip_hash      text
);
CREATE INDEX IF NOT EXISTS community_sessions_profile_idx
  ON community_sessions (profile_id);
CREATE INDEX IF NOT EXISTS community_sessions_expires_idx
  ON community_sessions (expires_at);

CREATE TABLE IF NOT EXISTS community_password_resets (
  token_hash   text PRIMARY KEY,
  profile_id   uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz
);
CREATE INDEX IF NOT EXISTS community_password_resets_profile_idx
  ON community_password_resets (profile_id);

CREATE TABLE IF NOT EXISTS community_email_verifications (
  token_hash   text PRIMARY KEY,
  profile_id   uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz
);
CREATE INDEX IF NOT EXISTS community_email_verifications_profile_idx
  ON community_email_verifications (profile_id);

CREATE TABLE IF NOT EXISTS community_builds (
  id                uuid PRIMARY KEY,
  author_id         uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  title             text NOT NULL,
  description       text NOT NULL DEFAULT '',
  mode              text NOT NULL CHECK (mode IN ('battleRoyale', 'zeroBuild')),
  playstyle         text NOT NULL
                      CHECK (playstyle IN ('aggressive', 'balanced', 'defensive', 'support')),
  slots             jsonb NOT NULL,
  share_code        text NOT NULL,
  moderation_status text NOT NULL DEFAULT 'VISIBLE'
                      CHECK (moderation_status IN ('VISIBLE', 'HIDDEN', 'REMOVED')),
  moderation_note   text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_builds_title_len CHECK (char_length(title) BETWEEN 3 AND 60),
  CONSTRAINT community_builds_description_len CHECK (char_length(description) <= 280),
  CONSTRAINT community_builds_share_code_len CHECK (char_length(share_code) <= 2048),
  CONSTRAINT community_builds_slots_shape CHECK (jsonb_typeof(slots) = 'array')
);
CREATE INDEX IF NOT EXISTS community_builds_visible_idx
  ON community_builds (moderation_status, created_at DESC);
CREATE INDEX IF NOT EXISTS community_builds_author_idx
  ON community_builds (author_id);

CREATE TABLE IF NOT EXISTS community_ratings (
  build_id     uuid NOT NULL REFERENCES community_builds (id) ON DELETE CASCADE,
  profile_id   uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  stars        smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (build_id, profile_id)
);

CREATE TABLE IF NOT EXISTS community_favorites (
  build_id     uuid NOT NULL REFERENCES community_builds (id) ON DELETE CASCADE,
  profile_id   uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (build_id, profile_id)
);

CREATE TABLE IF NOT EXISTS community_comments (
  id                uuid PRIMARY KEY,
  build_id          uuid NOT NULL REFERENCES community_builds (id) ON DELETE CASCADE,
  author_id         uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  body              text NOT NULL,
  moderation_status text NOT NULL DEFAULT 'VISIBLE'
                      CHECK (moderation_status IN ('VISIBLE', 'HIDDEN', 'REMOVED')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_comments_body_len CHECK (char_length(body) BETWEEN 1 AND 500)
);
CREATE INDEX IF NOT EXISTS community_comments_build_idx
  ON community_comments (build_id, created_at);

CREATE TABLE IF NOT EXISTS community_reports (
  id           uuid PRIMARY KEY,
  build_id     uuid REFERENCES community_builds (id) ON DELETE CASCADE,
  comment_id   uuid REFERENCES community_comments (id) ON DELETE CASCADE,
  reporter_id  uuid NOT NULL REFERENCES community_profiles (id) ON DELETE CASCADE,
  reason       text NOT NULL CHECK (reason IN ('SPAM', 'ABUSE', 'COPYRIGHT', 'OTHER')),
  details      text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'OPEN'
                 CHECK (status IN ('OPEN', 'REVIEWED', 'DISMISSED')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_reports_target CHECK (build_id IS NOT NULL OR comment_id IS NOT NULL),
  CONSTRAINT community_reports_details_len CHECK (char_length(details) <= 500)
);
CREATE INDEX IF NOT EXISTS community_reports_open_idx
  ON community_reports (status, created_at DESC);
