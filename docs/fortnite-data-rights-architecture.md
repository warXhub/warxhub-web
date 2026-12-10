# Fortnite Data & Rights Architecture

## Source registry

`data_intel.data_sources` is the authoritative rights register for external
sources. Every new source must be registered there before it is connected.
`approval_status` describes the review of source terms; `game_rights_cleared`
is a separate decision about the underlying Fortnite content and must not be
inferred from API access or a source license.

| Source ID | Approval | Commercial | Storage | Redistribution | Image hosting | Derivatives | Game rights |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `epic_fortnite_data_api` | `APPROVED` | Yes | Yes | No | No | Yes | Cleared |
| `api_fortnite_com` | `CONDITIONAL` | Yes | No | No | No | Yes | Not cleared |
| `fortnite_api_com` | `PENDING` | No | No | No | No | No | Not cleared |

Seed values are initial policy records, not a substitute for retaining
documented evidence and human legal review. `evidence_url`, `verified_at`,
`notes`, and any retention limit should be maintained as the review evolves.
Attribution is required by default.

## Rights gate

All source actions go through `SourceRightsService.assertSourceActionAllowed`:

- `LIVE_DISPLAY` is denied for `BLOCKED` sources and unregistered sources.
- `PERSIST_ARCHIVE` additionally requires `storage_allowed = true`.
- `HOST_IMAGES` additionally requires both `image_hosting_allowed = true` and
  `game_rights_cleared = true`.

The Fortnite-API.com connector is mapped to `fortnite_api_com`. Its metadata
may be shown live while it is not blocked, but it must not be archived or
hosted as imagery while its current registry permissions remain false. A
denied image action removes map image URLs without affecting textual POIs,
news, or playlists.

The legacy UUID source relationships on pipeline tables are retained under
`legacy_source_id`; the new nullable `source_id` columns reference the rights
registry. This preserves existing operational provenance while migrations
gradually associate records with their reviewed source.
