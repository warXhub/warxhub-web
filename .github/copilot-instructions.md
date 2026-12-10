# WARxHUB – verbindliche Copilot-Anweisungen

## Architektur

- Modularer Monolith. Web-Frontend ist Next.js (App Router, TypeScript, `next-intl` für `de`, vorbereitet für `en`, keine hartcodierten UI-Texte). Backend ist eine eigenständige NestJS REST-API (`/api/v1`) mit OpenAPI. Next.js greift NIEMALS direkt auf PostgreSQL zu.
- WARxHUB ist spielunabhängig aufgebaut. `core.games` ist die zentrale Registry für Spiel, Schema, Status und Fähigkeiten. Startspiele: `warzone` (`game_cod`), `bf6` (`game_bf`), `apex` (`game_apex`) und `fortnite` (`game_fortnite`). Die Architektur bleibt offen für weitere Shooter wie CS2, R6 und Tarkov; spielbezogene Daten gehören ausschließlich in das jeweilige Spiel-Schema.

## Datenbank (PostgreSQL)

- Getrennte Schemas `core` (profiles, user_roles, creators, creator_follows, posts, comments, post_likes, reports, moderation_logs, user_suspensions, audit_logs, user_build_imports, user_patch_acknowledgements) und `game_cod` (weapons, attachments, weapon_attachment_slots, patches, patch_weapon_impacts, patch_weapon_stat_changes, builds, build_attachments, maps, map_pois). Patch-Chronologie nutzt ausschließlich `sequence_number` (BIGINT).
- `data_intel` verwaltet spielübergreifend Quellen, Importe, normalisierte Datensätze, Änderungsvorschläge, KI-Analysen, redaktionelle Entscheidungen und Veröffentlichungsprotokolle. Jedes Datenobjekt muss auf Spiel und Quelle zurückführbar sein.

## WARxHUB Data Intelligence

- Betriebsmodus `automatic`: Datenerfassung, Normalisierung, Versionsvergleich, Qualitätsprüfung und KI-Analyse laufen automatisch. Status-/Grundendpunkte dürfen keine Live-Erfassung oder Scraping vortäuschen.
- Veröffentlichungsregel `auto_with_guardrails`: Datensätze aus geprüften, kommerziell zulässigen Quellen werden nach bestandenem Schema- und Plausibilitätscheck automatisch live geschaltet. Fehlerhafte, unplausible oder lizenzrechtlich blockierte Datensätze werden mit nachvollziehbarem Grund in `QUARANTINE` gehalten; sie dürfen den bisherigen Live-Stand nicht überschreiben.
- KI-Rolle: KI erzeugt automatisch deutsche und englische Zusammenfassungen sowie Buff-/Nerf-Hinweise. Sie darf verifizierte Quellfakten oder Messwerte niemals durch geschätzte Zahlen ersetzen und hat keine Publish-Rechte.
- Verbindliche Qualitätsstufen: `SOURCE_CONFIRMED`, `MULTI_SOURCE_CONFIRMED`, `AI_ESTIMATE`, `EDITORIAL_APPROVED`. `AI_ESTIMATE` darf niemals als verifizierter Messwert veröffentlicht werden; automatische Veröffentlichung setzt geprüfte kommerzielle Rechte sowie bestandene Schema- und Plausibilitätschecks voraus.
- Lizenz- und Rechteprüfung pro Datenquelle ist Pflicht. Kommerzielle Nutzung ist erst nach dokumentierter Prüfung zulässig; insbesondere dürfen Datenbanken mit Bedingungen wie `CC BY-NC-SA` nicht ungeprüft kommerziell übernommen werden.
- Neue Datenquellen müssen in `data_intel.data_sources` registriert und alle Aktionen über `SourceRightsService.assertSourceActionAllowed` freigegeben werden. Verbindliche Fortnite-Rechtematrix: [`docs/fortnite-data-rights-architecture.md`](../docs/fortnite-data-rights-architecture.md).

## Gastzugang

- Lokale Builds im `localStorage` (`client_build_id` UUIDv4), zustandslose Share-Links (`/de/warzone/builds/s/[payload]`) mit serverseitiger Validierung und `noindex, nofollow`.

## Designsystem (Carbon & Signal-Amber)

- `--bg-base: #0A0C10`, `--bg-surface: #12161D`, `--bg-elevated: #1B212C`, `--border-subtle: rgba(255,255,255,0.08)`, `--text-primary: #F3F5F8`, `--text-secondary: #94A3B8`, `--accent-primary: #FF6B00` (Text auf Orange immer `#0A0C10` SemiBold), `--status-buff: #10B981`, `--status-nerf: #EF4444`, `--status-intel: #38BDF8` (auch für ADJUSTED). Schriften: Barlow Condensed (Headlines), Inter (UI), JetBrains Mono mit `tabular-nums` (Stats/Codes). 4px-Grid, Radien 8px/12px, keine schweren Schatten, kein Neon-Glow.

## Code-Qualität

- Striktes TypeScript (`strict: true`), kein `any`, einheitliches API-Schema `{ data, meta }` / `{ error }`.
