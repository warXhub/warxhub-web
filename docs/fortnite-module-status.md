# WARxHUB – Fortnite-Modul: Status & Bestandsaufnahme

Stand: laufende Fertigstellung. Diese Datei dokumentiert Analyse, Rechtezustand,
implementierte Änderungen und offene Blocker – ohne erfundene Fertigstellungen.

## 1. Architekturüberblick

- **Frontend:** Next.js (App Router, TypeScript, next-intl de/en)
- **Backend:** NestJS REST unter `/api/v1` (OpenAPI unter `/api/docs`)
- **Datenbank:** PostgreSQL, Schemas `core`, `game_cod`, `game_bf`, `game_apex`, `game_fortnite`, `data_intel`
- Das Frontend greift ausschließlich über das Backend zu – keine Drittanbieter-Calls, keine API-Keys im Frontend.

### Vorhandene Fortnite-Routen (Frontend)

| Route | Inhalt |
|---|---|
| `/{locale}` | Fortnite-Startseite (Hero, META, Map-Vorschau, Patch-Radar, Community, Sidebar) |
| `/{locale}/fortnite/meta` | Fortnite Live-Module (Karte, Arsenal/Shop, Stats, Studio) inkl. Tactical Map |
| `/{locale}/warzone/meta`, `/warzone/weapons/[slug]`, `/warzone/builds/s/[payload]` | Warzone (bestehendes Modul) |
| `/{locale}/[game]/meta` | BF6 & Apex (Modul im Aufbau) |
| `/{locale}/admin/intel` | Data-Intelligence-Editorial (Admin-Token) |

### Vorhandene Fortnite-Backend-Endpunkte

| Endpunkt | Zweck | Rechte-Gate |
|---|---|---|
| `GET /games/fortnite/meta` | veröffentlichte Karte/News/Playlists (`FortniteService`) | LIVE_DISPLAY (`fortnite_api_com`) |
| `GET /games/fortnite/schema-summary` | Zeilenzahlen der Fortnite-Tabellen | keine Datenauslieferung |
| `GET /games/fortnite/stats` | Spieler-Stats (API-Key) | über Live-Connector |
| `GET /games/fortnite/map` | Karte/POIs (Live-Quelle + kuratierter Fallback) | LIVE_DISPLAY (`api_fortnite_com` + `fortnite_api_com`) |
| `GET /games/fortnite/weapons`, `shop`, `battlepass`, `cosmetics`, `cosmetics/:id`, `player-stats`, `replays/:matchId`, `events` | Live-Quelle | LIVE_DISPLAY (`api_fortnite_com`) |
| `GET /games` | Spiel-Registry | – |
| `GET /data-intel/*` | Quellen, Rechte, Pipeline, Vorschläge | Admin-Token |

## 2. Rechte-Registry (Ist-Zustand, data_intel.data_sources)

| source_id | approval_status | commercial | storage | redistribution | image_hosting | game_rights | verified_at | evidence_url |
|---|---|---|---|---|---|---|---|---|
| `fortnite_api_com` | **PENDING** | false | false | false | false | false | NULL | `https://fortnite-api.com/` |
| `api_fortnite_com` | **CONDITIONAL** | true | false | false | false | false | NULL | `https://dev.epicgames.com/docs/fortnite` |
| `epic_fortnite_data_api` | APPROVED | true | true | false | false | true | NULL | Epic ToS |

Zeilen mit `verified_at = NULL` und `evidence_url` ohne konkretes Lizenzdokument sind
**nicht** als dokumentiert geprüft zu behandeln. Es gab in diesem Arbeitsschritt
**keine** Änderung an Rechtefreigaben.

## 3. Fail-closed-Verhalten (implementiert)

- `SourceRightsService.assertSourceActionAllowed`
  - `LIVE_DISPLAY` nur bei `APPROVED` **und** `commercial_allowed=true`.
  - `PENDING`, `CONDITIONAL`, `BLOCKED`, `UNVERIFIED` (fehlender Eintrag), nicht konfigurierte Registry und DB-Fehler sperren.
  - `PERSIST_ARCHIVE` nur bei `storage_allowed`; `HOST_IMAGES` nur bei Bild- **und** Spielrechten.
- `AutoSyncService` + `guardrail-validator`: `AUTO_PUBLISHED` setzt `rightsConfirmed` aus der Registry voraus; sonst `QUARANTINE` (`SOURCE_RIGHTS_NOT_CONFIRMED`). Keine statischen Connector-Konstanten als Freigabe.
- `FortniteService.getMeta`: prüft Registry; bei Sperre `IN_DEVELOPMENT`, leere Daten, `mapImages: null`, alte Snapshots/Caches werden geleert.
- **Live-Connector (`/games/fortnite/*`)**: prüft `LIVE_DISPLAY` für `api_fortnite_com`; bei Sperre wird **kein** Cache geschrieben und ein kontrollierter Blocked-Payload
  `{ status: "UNAVAILABLE", messageCode: "RIGHTS_NOT_CLEARED" }` geliefert (vorher: HTTP 403).
- Historische 71 `auto_published_records` (`rights_status=UNVERIFIED`) bleiben unverändert und werden nicht öffentlich ausgeliefert.

## 4. Datenquellen-Bewertung

| Quelle | Daten | Aktualisierung | Kommerziell | Speicherung | Bilder | Status |
|---|---|---|---|---|---|---|
| Epic (offiziell) | keine öffentliche, uneingeschränkte REST-API ohne Partner-/Key-Vertrag | – | ungeklärt | – | – | **BLOCKIERT** (kein Vertrag) |
| `fortnite-api.com` (Public JSON) | Karte, News, Playlists | Pull, TTL | laut Registry nicht freigegeben | nicht erlaubt | nicht erlaubt | **TECHNISCH FERTIG, RECHTLICH GESPERRT** |
| `api-fortnite.com` (API-Key) | Shop, Waffen, Battlepass, Cosmetics, Stats, Replays, Events | Pull, TTL | laut Registry `CONDITIONAL` → gesperrt | nicht erlaubt | nicht erlaubt | **TECHNISCH FERTIG, RECHTLICH GESPERRT** |

Es wurden **keine** neuen kostenpflichtigen Quellen aktiviert und keine Abos geändert.

## 5. Phasenstatus

| Phase | Bereich | Status |
|---|---|---|
| 1 | Projektanalyse / Bestandsaufnahme | **FERTIG** (dieses Dokument) |
| 2 | Rechteprüfung & sichere Datenarchitektur | **FERTIG** (fail-closed überall, Tests grün) |
| 3 | Datenquellen & API | **TEILWEISE FERTIG** – Endpunkte vorhanden, Ausgabe rechtlich gesperrt |
| 4 | META, Waffen, Loadouts | **TEILWEISE FERTIG** – Waffenlisten-UI/Empty States vorhanden, Waffen-/Build-Detailseiten offen; Daten gesperrt |
| 5 | Tactical Map | **FERTIG (DEMO)** – eigenständige interaktive Karte `/{locale}/fortnite/map` (Zoom/Pan/Layer/POI/Suche, neutrales Koordinatensystem); Live-POIs und lizenzierte Basiskarte rechtlich gesperrt |
| 6 | Intel & Patch Radar | **TEILWEISE FERTIG** – Radar mit echten Daten/Empty State; Detailseiten/Filter offen (Daten gesperrt) |
| 7 | Items, Cosmetics, Shop | **TECHNISCH FERTIG, RECHTLICH GESPERRT** |
| 8 | Creative / UEFN | **TECHNISCH FERTIG, RECHTLICH GESPERRT** (Studio-Endpunkte) |
| 9 | Community & persönlicher Hub | **TEILWEISE FERTIG** – lokale Builds/Favoriten-Basis, Community als Vorbereitung markiert; Auth-Backend fehlt |
| 10 | Design & Responsive | **FERTIG** (1920/1366/390 per CDP verifiziert, Overflows 0) |
| 11 | Tests/Builds | **FERTIG** für den aktuellen Umfang (siehe unten) |
| 12 | Abnahme/Doku | **LAUFEND** (dieses Dokument) |

## 6. Tests & Builds (aktueller Stand)

```powershell
# Backend
cd backend
node node_modules/@nestjs/cli/bin/nest.js build
node --no-experimental-strip-types -r ts-node/register --test test/source-rights.service.spec.ts test/guardrail-validator.spec.ts test/fortnite.service.spec.ts test/api-fortnite-live.rights.spec.ts

# Frontend
cd frontend
node node_modules/typescript/bin/tsc --noEmit
node node_modules/eslint/bin/eslint.js .
node node_modules/next/dist/bin/next build
```

Ergebnis: Backend-Build 0, **alle 31 Unit-Tests grün** (Rechte-Matrix, Guardrails,
Fortnite-Fail-closed, Live-Gate inkl. „kein Cache bei Sperre"), Frontend tsc 0,
ESLint 0 Errors (1 bestehende Warnung `WarxhubLogo`), `next build` 0.

## 7. Lokal starten

```powershell
# 1) Backend (Port 4000, nutzt backend/.env)
cd backend
node node_modules/@nestjs/cli/bin/nest.js start --watch

# 2) Frontend (Port 3000, nutzt frontend/.env.local → NEXT_PUBLIC_API_URL)
cd frontend
node node_modules/next/dist/bin/next dev -p 3000
```

- Health: `http://localhost:4000/api/v1/health`
- Fortnite-UI: `http://localhost:3000/de/fortnite/meta`, Startseite `http://localhost:3000/de`
- Admin: `http://localhost:3000/de/admin/intel` (Token aus `backend/.env`, `ADMIN_API_TOKEN`)
- CORS des Backends erlaubt standardmäßig nur `http://localhost:3000` – Tests von anderen Ports/Origins werden geblockt.

## 8. Offene Blocker (bewusst nicht umgesetzt)

1. **Keine Rechtefreigabe** für `fortnite_api_com` / `api_fortnite_com` (PENDING/CONDITIONAL, `verified_at` NULL, kein Lizenzdokument). Ohne dokumentierte Prüfung bleiben Live-Daten gesperrt.
2. **Keine DB-Migrationen** (nicht destruktiv, nicht freigegeben).
3. **Keine Aktivierung kostenpflichtiger Tarife**; der FREE-Tarif liefert zudem `TIER_LOCKED` für einzelne Endpunkte.
4. **Community/Auth**: Backend für Profile/Login existiert nicht; Module bleiben als „in Vorbereitung" markiert.
5. **Eigenständige Karten-App** mit Zoom/Pan/Layern ist vorbereitet, aber ohne lizenzierte Kartenbasis und POI-Daten nicht inhaltlich befüllbar.


## 9. Tactical Map Explorer (implementiert, DEMO)

- Route: `/{locale}/fortnite/map` (z. B. `/de/fortnite/map`); verlinkt von der Startseite (Hero „Karte ansehen" und Map-Vorschau „Interaktive Karte öffnen").
- Funktionen: Zoom (Buttons + Mausrad, 1–4×), Pan (Pointer-Drag, begrenzt), Reset, Vollbild (sofern Browser-API verfügbar), Raster-Toggle, Suche, Kategorie-Filter (Named Locations, Landmarks, Loot, NPCs, Events), Marker + Detailpanel (Kategorie, Koordinaten, Quelle), Markerliste, Legende, Responsive.
- Daten: ausschließlich **DEMO**-Marker (`frontend/src/lib/fortnite-map-demo.ts`), in der UI klar als „DEMO" markiert; keine echten Fortnite-Daten, keine Kartenbilder, keine Live-API-Aufrufe.
- Koordinatensystem: normalisiert 0..1, Ursprung oben links (Nord-West), x → Ost, y → Süd; Darstellung als CSS-Prozent. Eine lizenzierte Kartenbasis kann als Hintergrund-Layer in `.fn-map-stage` eingesetzt werden, solange sie dieselbe normalisierte Schnittstelle (`MapExplorerPoi`) bedient.
- Rechte-Gate aus Phase 2 bleibt unverändert aktiv.

## 10. Echte Fortnite-Inselkarte (Integration, rechtegesperrt)

**Quelle:** `fortnite-api.com` `GET /v1/map` (beschriftete und unbeschriftete Varianten,
POI-Liste, Season-Label) – gekapselt hinter `FortniteMapProvider`
(`backend/src/modules/fortnite/fortnite-map.provider.ts`). Ein Wechsel der Quelle
erfolgt ausschließlich über den DI-Token `FORTNITE_MAP_PROVIDER`; Provider dürfen
keine POIs erfinden.

**Zentrale Freigabeschaltung:** `GET /api/v1/games/fortnite/island-map`
(`FortniteIslandMapService`). Auslieferung nur wenn **alle** Bedingungen erfüllt sind:

1. `SourceRightsService.assertSourceActionAllowed(sourceId, "LIVE_DISPLAY")` erlaubt,
2. `FORTNITE_MAP_PUBLIC_ENABLED=true` (Default: nicht gesetzt ⇒ gesperrt),
3. Bild-URLs nur zusätzlich bei `HOST_IMAGES` (Bild- **und** Spielrechte).

Sonst kontrollierte Antwort ohne Daten: `RIGHTS_NOT_CLEARED`, `PUBLIC_DISABLED`,
`UPSTREAM_UNAVAILABLE` oder `NOT_CONFIGURED`, jeweils `data: null`. Cache
(In-Memory, TTL `FORTNITE_MAP_CACHE_TTL_SECONDS`, Default 900 s) wird **nur** für
freigegebene Daten geschrieben; Rechte-Gate-Fehler werden nie gecacht.

**Konfiguration (alle optional, keine Secrets im Frontend):**

| Variable | Zweck | Default |
| --- | --- | --- |
| `FORTNITE_MAP_PUBLIC_ENABLED` | zentrale Produktivfreigabe | aus (gesperrt) |
| `FORTNITE_MAP_SOURCE_ID` | Registry-Quelle | `fortnite_api_com` |
| `FORTNITE_MAP_PROVIDER_URL` | Provider-Endpunkt | `https://fortnite-api.com/v1/map` |
| `FORTNITE_MAP_LANGUAGE` | POI-Sprache | `de` |
| `FORTNITE_MAP_VERSION` | Season-/Versionslabel, falls Quelle keins liefert | – |
| `FORTNITE_MAP_CACHE_TTL_SECONDS` | Cache-TTL | `900` |

**Frontend:** `/{locale}/fortnite/map` rendert serverseitig (SSR) das Gate-Ergebnis.
Bei Freigabe wird die reale Karte (Bild + POIs, Zoom/Pan/Suche/Filter/Legende/
Vollbild) über `FortniteMapExplorer source={...}` gerendert; bei Sperre erscheint
eine Sperrkarte mit Rechte-Status – **keine** Demo-/Fantasiekarte als Ersatz.
Kartenbild wird als `<img className="fn-map-basemap">` in die Stage gelegt,
POIs als Prozent-Marker; Koordinaten werden serverseitig auf 0..1 normalisiert.

**Status:** Integration technisch fertig, **öffentlich gesperrt**
(Registry `PENDING`, Freigabeschalter aus). Ist ein Secret/Key nötig? Nein – der
Provider ist keyless; es werden keine Schlüssel im Frontend veröffentlicht.

## 11. Fortnite Core: META / INTEL / COMMUNITY (Stand dieses Laufs)

### META
- Neue Route `/{locale}/fortnite/weapons`: serverseitig rechtegegateter Waffenkatalog
  (`GET /games/fortnite/weapons`), bei Freigabe Client-Katalog mit Suche, Kategorie-,
  Seltenheitsfilter, Favoriten (localStorage), Sortierung nach Schaden.
- Neue Route `/{locale}/fortnite/weapons/[id]`: Detailseite mit Werte-Raster
  (Schaden/Feuerrate/Magazin/Nachladen), Metadaten und Cross-Links zu Karte
  (`/fortnite/map?q=<Name>`) und Community.
- Fehlende Werte werden als „—“ gerendert, nie geschätzt; bei gesperrten Rechten
  erscheint ein Sperrblock mit Quellenstatus statt Platzhaltern.
- **Offen:** echte Loadout-/Aufsatzkonfigurationen für Fortnite (bisher Warzone-
  Domäne), Build-Codes im Fortnite-Kontext, Ranglisten.

### INTEL
- Neue Route `/{locale}/fortnite/intel`: Hub mit Karte, Waffen-META und Community
  plus News-/Patchnote-Bereich (`fetchFortniteMeta`, `title/body` lokalisiert).
- Karte unterstützt Deeplink-Suche `?q=` (aus Waffen, News, Community).
- Karte bleibt rechtegegatet (siehe §10); News zeigen bei Sperre explizit
  `NEWS_NOT_RELEASED` statt erfundener Patch-Inhalte.
- **Offen:** News-Detailseiten (Quelle gesperrt), Event-Kalender (Quelle gesperrt).

### COMMUNITY
- Neue Route `/{locale}/fortnite/community` (statisch, Client): explizites
  `AUTH_BACKEND_NOT_AVAILABLE`-Gate, keine Pseudo-Logins, keine offenen
  Schreib-Endpunkte; lokal gespeicherte Builds (localStorage, `guest-builds`)
  werden gelesen und mit der Waffen-META verlinkt.
- Veröffentlichen/Bewerten/Kommentieren: **bewusst nicht gebaut**, bis ein
  sicheres Auth-Backend existiert.

### Qualitätssicherung
- `tsc --noEmit` Frontend: 0 Fehler. `next build` (16.5.1): erfolgreich,
  23/23 Seiten, neue Routen im Manifest.
- SSR-Rauchtest auf Produktionsserver 3103: alle vier Routen HTTP 200, jeweils
  H1 vorhanden, keine Demo-/Fake-Daten im HTML, Sperr-/Hub-Blöcke korrekt.
- **Nicht abgeschlossen:** Pixel-Prüfung 1920/1366/390 (CDP-Skript lieferte kein
  Ergebnis) und ESLint-Lauf in diesem Abschnitt.


## 12. Quality Gate & echte Kartenquelle (verifizierter Stand)

### Gate-Ergebnisse
| Prüfung | Ergebnis |
| --- | --- |
| ESLint (frontend, komplett) | **0 Errors**, 1 bekannter Warning (`<img>` in `WarxhubLogo`) |
| TypeScript Frontend | **0 Fehler** |
| TypeScript Backend | **0 Fehler** |
| Backend-Tests | **39/39 grün** (inkl. `parsePngSize`, `worldBounds`) |
| `next build` | **erfolgreich**, 23/23 Seiten, alle neuen Routen im Manifest |

### Visuelle Prüfung (Browser, CDP, echter Produktionsbuild)
- `/fortnite/weapons` 1920/1366/390: H1, Badge „RECHTE GESPERRT“, **Overflow 0** (1920/1366: −15 px = Scrollbar), keine Runtime-Fehler.
- `/fortnite/intel` 1920/1366/390: Hub-Grid + News-Block, kein Overflow.
- `/fortnite/community` 1920/1366/390: Auth-Gate + lokale Builds, kein Overflow.
- `/fortnite/map` (mit `?q=Tilted`) 1920/390: Sperrkarte, kein Overflow, Screenshots gesichtet.
- `/fortnite/weapons/[id]` 1920/1366/390: gemessen; dabei **fehlendes `<h1>` gefunden** → behoben, anschließend SSR-verifiziert (`h1: true`).

### Behobene Defekte aus diesem Gate
1. **Umlaut-Transliteration** in allen deutschen `fortniteCore`-Texten („verfuegbar“, „Oeffentlichkeit“ …) → sauberes UTF-8 („verfügbar“, „Öffentlichkeit“, „Behelfslösung“); per SSR + Browser verifiziert.
2. **Waffen-Detailseite ohne `<h1>`** im gesperrten Zustand → Header mit H1 + Status-Badge ergänzt.

### Echte Kartenquelle – gemessene Fakten (serverseitiger Probe, 2026-12-10)
- Endpunkt `https://fortnite-api.com/v1/map` → **HTTP 200**, Antwort enthält nur `{ images, pois }`.
- **42 echte POIs** mit echten Weltkoordinaten (z. B. `x ≈ −117.376 … 76.610`, `y ≈ −113.174 … 86.776`), keine erfundenen Daten.
- Zwei Varianten: `map.png` (unbeschriftet) und `map_de.png` (deutsch beschriftet), beide **2048 × 2048 PNG** (Seitenverhältnis **1:1**, ~3,5 MB).
- **Season-/Versionsfeld liefert diese Quelle nicht** → `season = null`; Label nur über `FORTNITE_MAP_VERSION`.
- Provider erweitert: Auflösung wird real aus dem **PNG-Header per Range-Request (33 Byte)** gelesen, `worldBounds` wird aus den POI-Extrema berechnet; beides getestet.

### Rechte- und Freigabestatus (unverändert)
- `fortnite_api_com`: **PENDING** (`verified_at` NULL) → keine Live-Anzeige, keine Bild-URLs öffentlich.
- `api_fortnite_com`: **CONDITIONAL** → gesperrt.
- Zentrale Freigabe `FORTNITE_MAP_PUBLIC_ENABLED`: **nicht gesetzt** (Default gesperrt).
- Keine Rechteprüfung umgangen; keine Schlüssel im Frontend; keine Migration/Löschung bezahlter Dienste.


## 13. Fortnite Loadouts & Builds (implementiert)

**Domäne (DOM-frei, getestet):** `frontend/src/lib/fortnite-loadout-model.ts`
- Modi: `battleRoyale`, `zeroBuild`; Spielstile: aggressiv/ausgeglichen/defensiv/support.
- Genau fünf Inventarplätze (Slot 1–5), max. 5 belegt; Waffe **oder** freie Bezeichnung pro Slot.
- Validierung: Name 3–60, Beschreibung ≤280, Ersteller ≤40, Slot-Label ≤40,
  keine doppelten Slots, keine doppelte Waffe, kein leeres Loadout, ungültige Modi/Slots.
- Share-Code: `FNL1.` + Base64URL(UTF-8 JSON), max. 2048 Zeichen, strikte Dekodierung.
- Operationen: create, update, delete, duplicate, toggleFavorite, filter (Modus/Stil/
  Favoriten/Waffe/Text), sort (updated/created/name/favorite).

**Speicherung:** `frontend/src/lib/fortnite-loadouts.ts` – localStorage-Key
`warxhub.fn-loadouts.v1`, Abo via CustomEvent + `storage`-Event, Lesevalidierung
(`isFortniteLoadout`), keine Serverübertragung.

**UI:** `frontend/src/components/games/FortniteLoadouts.tsx` + Route
`/{locale}/fortnite/loadouts` (Katalog serverseitig rechtegegatet; ohne Freigabe
manuelle Bezeichnungen statt erfundener Werte) und Build-Route
`/{locale}/fortnite/builds/[code]` (Share-Link, Import in lokale Loadouts,
ungültiger Code → kontrollierter Fehlerzustand).

**Verifikation:** 7 neue Modelltests (node:test) + bestehende 39 Tests;
`tsc` 0; ESLint 0 Errors (1 bekannte `<img>`-Warnung); Build 25/25 Seiten.
E2E im Browser: Share-Code → Import → Karte mit Share-URL, 1920/1366/390 ohne Overflow.
**Behobener Defekt aus dem Screenshot-Check:** fehlender i18n-Key `all`
(Filter zeigte `fortniteLoadouts.all`) – ergänzt in de/en.

**Offen:** Community-Synchronisierung (kein Auth-Backend), Aufsätze/Modifikationen nur
nach Saison-/Rechte-Nachweis, Live-Waffenauswahl erst nach Quellenfreigabe.

## 14. Fortnite Community – Backend-System (Stand)

**Bestand:** Kein Supabase im Repository, kein Auth-System vorhanden. Einzige Auth war
`AdminTokenGuard` (ENV `ADMIN_API_TOKEN`) für Data-Intel-Admin-Routen. Datenbank ist
PostgreSQL über den bestehenden `pg`-Pool; Migrationen 001–007 vorhanden, keine
Community-Tabellen und keine öffentlichen Schreib-Endpunkte.

**Implementiert (Backend, `backend/src/modules/community/`):**
- `community-build.validator.ts` – serverseitige Validierung (Titel 3–60, Beschreibung
  ≤280, Modus/Spielstil-Enums, 5 Slots, keine doppelten Slots/Waffen, Weapon-ID-Muster,
  Share-Code strukturell `FNL1.<base64url>` ≤2048) – Client-Payload wird nie vertraut.
- `community-security.ts` – scrypt (N=16384, r=8, p=1, Salt 16 B, Key 32 B),
  `timingSafeEqual`, Session-Token (32 B random, nur SHA-256-Hash gespeichert),
  Cookie-Parsing, Sliding-Window-RateLimiter, `resolveRole` (nur DB-Werte).
- `community.repository.ts` – Profile, Sessions, Builds (Liste mit Rating-/Favoriten-/
  Kommentar-Aggregaten, Filter/Sort, Autor-Prüfung in SQL), Ratings, Favoriten,
  Kommentare, Reports, Moderation.
- `community.service.ts` – Registrierung/Login/Logout/Me, Publish/Update/Delete,
  Rate (1–5), Favorit, Kommentar, Report (Limit 10/24 h), Profil, Moderation (nur admin),
  Rate-Limits pro Route/IP/Nutzer.
- `community-session.guard.ts` – Session aus HttpOnly-Cookie, Rolle aus DB,
  CSRF-Header `x-warxhub-csrf: 1` für alle Mutationen.
- `community.controller.ts` – `/api/v1/community/...` (Auth, Builds, Profil).
- CORS: `credentials: true`, Header `x-warxhub-csrf` ergänzt (Hauptanwendung).
- Migration `database/migrations/008_init_fortnite_community.sql` erstellt,
  **nicht ausgeführt** (CHECK-Constraints, Indizes, ON DELETE CASCADE).

**Tests:** 10/10 in `backend/test/community-security.spec.ts` (Validator-Matrix,
Share-Code-Tampering, Passwort-Policy/Hashing, Session-Hashing, Cookie-Parsing,
Rate-Limit-Fenster, Rollenauflösung). Backend-`tsc`: 0 Fehler.

**Frontend:** `frontend/src/lib/community-api.ts` (typisierter Client mit
`credentials: include`, CSRF-Header, Envelope-Unwrap) sowie i18n-Keys/CSS vorhanden.
Die Community-**Oberfläche** (Login-Formular, Publish-Flow, Build-Detail, Profil,
Kommentare/Reports) wurde in diesem Lauf **nicht fertiggestellt** und deshalb
zurückgerollt; die bestehende Community-Seite bleibt im vorherigen Zustand.
Frontend-`tsc` 0, Produktionsbuild erfolgreich.

**Benötigte Umgebungsvariablen:** `DATABASE_URL` (vorhanden), `CORS_ORIGIN`,
`NODE_ENV` (Cookie `secure`). Keine neuen Secrets, kein Supabase, keine
kostenpflichtigen Dienste.

**Anwendung der Migration (manuell, nicht automatisch):**
`psql "$DATABASE_URL" -f database/migrations/008_init_fortnite_community.sql`

**Offen:** Community-UI, Profilseite, Moderationskonsole, Admin-Bootstrap
(kein Admin-Konto angelegt), E-Mail-Verifikation/Passwort-Reset, Kontolöschung
(GDPR), Inhaltslizenz-/Moderationsrichtlinie, Freigabe der Migration.

## 15. Fortnite Community – Frontend (Umgesetzt)

**Komponenten/Routen:**
- `components/community/FortniteCommunityApp.tsx` – Session-Karte (Login/Registrierung/
  Logout, Handle-/Passwort-Hinweise, Ladezustand, Fehlercodes), Publish-Karte
  (lokales Loadout → Community-Build inkl. Share-Code), Hub mit Sortier-Tabs
  (neueste/beliebt/bewertet), Suche, Modus- und Spielstil-Filter, Build-Karten
  (Ersteller, Datum, ★-Schnitt, Favoriten, Kommentarzahl).
- `/{locale}/fortnite/community` – Header + App + lokale Loadout-Sektion (bleibt nutzbar).
- `/{locale}/fortnite/community/builds/[id]` – Detailseite: Slots, Share-Link,
  Bewerten (1–5), Favorit, Kommentare (Liste + Formular), Melden (Grund + Details),
  eigene Builds bearbeiten (Titel/Beschreibung) und löschen (nur Owner, per DB-Rolle
  und Autorprüfung im Backend).
- `/{locale}/fortnite/community/profiles/[handle]` – öffentliches Profil
  (Anzeigename, Handle, Bio, Mitglied seit, veröffentlichte Builds).
- `/{locale}/admin/community` – Moderationskonsole; zeigt nur bei `role === "admin"`
  aus `/community/auth/me`, sonst „Keine Berechtigung". Aktionen: sichtbar/verbergen/
  entfernen über die Session-geschützte API.

**API-Verknüpfung:** ausschließlich über den bestehenden Client
`frontend/src/lib/community-api.ts` (`credentials: "include"`, CSRF-Header für
Mutationen, Envelope-Unwrap). Erweitert um `profile`, `update`, `moderate`,
`isCommunityUnavailable` und `communityErrorCode`. Keine parallele API.

**Fehler-/Ladezustände:** Migration 008 fehlt → Banner „Community nicht verfügbar"
mit Code (NETWORK_ERROR/HTTP_500), Retry, Hinweis auf lokale Loadouts; Auth- und
Publish-Buttons deaktiviert; keine automatischen Schreibversuche. Build-/Profil-/
Admin-Seiten haben eigene Sperr- bzw. Ladenzustände; 404/500/401/403 werden gemappt.

**Sicherheit:** Passwörter nur als scrypt-Hash im Backend, Session als HttpOnly-
Cookie (SameSite=Strict) – **kein localStorage-Token**, kein Passwort im State-Store.
Admin-Rolle ausschließlich serverseitig; Frontend zeigt den Admin-Link nur an,
die Berechtigung erzwingt der Server. Keine neuen Schreib-Endpunkte erfunden.

**QS:** TypeScript 0 Fehler, ESLint 0 Errors (1 bestehende `<img>`-Warnung),
Produktionsbuild erfolgreich (27/27 Seiten, neue Routen im Manifest).
Browserprüfung 1920/1366/390: Community (Banner + Auth), Build-Detail (Sperrseite),
Profil (Sperrseite), Admin (Sperrseite) – jeweils **kein horizontaler Overflow**,
H1 vorhanden (Build-Seite: H1 nach Fix verifiziert). Screenshot 390 gesichtet.

**Nicht möglich (bewusst):** echte Login-/Publish-/Rating-Flows gegen die DB, weil
Migration 008 nicht eingespielt ist. Migration wurde **nicht** ausgeführt.

## 16. Community-Aktivierung: DB-Review, Bootstrap, Kontosicherheit, E2E

### Phase 1 – Migrationsprüfung (008 vs. 001–007)
**Kritischer Fund (behoben):** `CONSTRAINT ... UNIQUE (lower(email))` ist in PostgreSQL
unzulässig – die Migration wäre an dieser Stelle abgebrochen. Ersetzt durch
`CREATE UNIQUE INDEX IF NOT EXISTS community_profiles_email_lower_idx`.

Weitere Prüfpunkte:
- **Schema:** 001–007 nutzen eigene Schemas (core, game_cod, data_intel, game_bf,
  game_apex, game_fortnite); 008 legt `community_*` im Default-Schema an. Keine
  Namenskollision, **keine** FK-Abhängigkeit zu Game-/Intel-Tabellen → bewusst so belassen.
- **Foreign Keys:** alle Kindtabellen referenzieren `community_profiles`/`community_builds`
  mit `ON DELETE CASCADE`; `community_reports` erlaubt Build **oder** Kommentar (CHECK).
- **Indizes:** Sessions (profile, expires), Builds (sichtbar+Zeit, Autor), Kommentare
  (Build+Zeit), Admin-Teilindex, Reports (Status+Zeit), Reset-/Verify-Tabellen (profile).
- **Constraints:** Titel 3–60, Beschreibung ≤280, Share-Code ≤2048, Slots nur Array
  (inhaltlich serverseitig validiert), Sterne 1–5, Kommentar 1–500, Handle-Format,
  Rollen-/Status-/Report-Enums.
- **Idempotenz:** `CREATE TABLE/INDEX IF NOT EXISTS`; Hinweis in der Datei, dass
  `CREATE TABLE IF NOT EXISTS` **keine** Spalten ergänzt → künftige Änderungen als
  neue Migration.
- **Rollback:** Drop-Reihenfolge (Kinder zuerst) im Dateikopf dokumentiert; nur auf
  Nicht-Produktions-DBs vorgesehen.
- **Nicht ausgeführt.**

### Phase 2 – Admin-Bootstrap (bewusst ohne HTTP)
`backend/scripts/bootstrap-admin.ts` + `community-bootstrap.ts`:
- Nur server-seitig per CLI mit `DATABASE_URL`; **kein** Endpoint, keine öffentliche
  Rollenvergabe.
- Verlangt `BOOTSTRAP_ADMIN_EMAIL` (bereits registriertes, aktives Profil).
- Verweigert, sobald ein Admin existiert (Exit 2) → **nicht wiederverwendbar**.
- Exit-Codes: 0 ok, 2 Admin vorhanden, 3 Profil fehlt, 4 Konfiguration fehlt, 5 DB-Fehler.
- Getestet: `canBootstrapAdmin`, E-Mail-Normalisierung, Exit-Codes.

### Phase 3 – Kontosicherheit (vorbereitet, ohne Mail-Dienst)
Neue Tabellen in 008: `community_password_resets`, `community_email_verifications`;
neue Profilspalten `email_verified_at`, `deleted_at`.
Endpunkte:
- `POST /community/auth/password-reset/request` – generische Antwort (keine
  Konto-Enumeration), Token-Hash 30 min gültig, Rate-Limit 3/h/IP.
- `POST /community/auth/password-reset/confirm` – atomare Einmal-Nutzung, scrypt-Rehash,
  **widerruft alle Sessions**.
- `POST /community/auth/verify-email/request` (Session) / `.../confirm` – Token-Hash 24 h.
- `DELETE /community/auth/account` (Session + Passwort + CSRF) – **Soft-Delete**:
  Anonymisierung (Handle `deleted_*`, E-Mail `*@deleted.invalid`), Passwort neutralisiert,
  Rolle `user`, alle Sessions gelöscht, eigene Builds/Kommentare auf `REMOVED`
  (keine Hard-Deletes, Moderationshistorie bleibt).
- Kein Mailversand aktiviert; Token-Echo nur mit `COMMUNITY_E2E_TOKEN_ECHO=true`
  (dokumentiert, für lokale E2E; in Produktion nicht setzen).

### Phase 4 – E2E-Testplan
`backend/test/community.e2e.spec.ts` deckt ab: Registrierung, Login,
Session-Wiederherstellung, Logout, Publish, Bewerten, Favorisieren, Kommentieren,
Melden, fremdes Bearbeiten (403), Moderationsverbot ohne Admin (403), Zugriff ohne
Session (401) und ohne CSRF-Header (403), Passwort-Reset (inkl. Token-Echo-Pfad) und
Konto-Löschung inkl. Session-Widerruf.
**Schutz:** läuft nur mit `COMMUNITY_E2E_BASE_URL`; Hosts außer localhost/127.0.0.1
werden ohne `COMMUNITY_E2E_ALLOW_REMOTE=true` abgelehnt; eigener Zufalls-Account,
Cleanup per Soft-Delete. **Ohne Test-DB wird der Test übersprungen** (kein Docker
installiert, kein Container gestartet, keine produktive DB berührt).

### Phase 5 – Ergebnisse
| Prüfung | Ergebnis |
| --- | --- |
| Backend TypeScript | **0 Fehler** |
| Backend-Tests gesamt | **60 Tests: 59 grün, 0 Fehler, 1 übersprungen** (E2E ohne Test-DB) |
| Community-Tests (`community*.spec.ts`) | 14 Tests: 13 grün, 1 übersprungen |
| ESLint Frontend | **0 Errors**, 1 bestehende `<img>`-Warnung |
| Frontend-Produktionsbuild | **Exit 0**, 27/27 Seiten, TypeScript im Build bestanden |

**Sicherheitsprüfung (Kurz):** keine Rollenvergabe über HTTP; Session-Hashes statt
Tokens in der DB; HttpOnly + SameSite=Strict + CSRF-Header; generische Reset-Antworten;
Einmal-Tokens mit Ablauf; Rehash + Session-Widerruf bei Reset; Soft-Delete statt
Datenvernichtung; Konto-Enumeration vermieden; keine Secrets im Code/Log
(Bootstrap loggt nur den Handle).

**Neue Umgebungsvariablen (alle optional, keine Secrets im Frontend):**
`BOOTSTRAP_ADMIN_EMAIL` (nur CLI), `COMMUNITY_E2E_TOKEN_ECHO` (nur lokale Tests),
`COMMUNITY_E2E_BASE_URL`, `COMMUNITY_E2E_ALLOW_REMOTE` (nur Test-Suite).

**Freigabe-Status:** Migration 008 ist nach der Korrektur **inhaltlich bereit für eine
manuelle Freigabe** (nicht ausgeführt). Offen vor Produktivstart: Migration einspielen,
Admin per CLI bootstrappen, Mailversand für Reset/Verifikation entscheiden (aktuell
bewusst inaktiv), Moderationsrichtlinie, Lasttest der Rate-Limits (in-memory, pro Instanz).

## 17. Community-Aktivierungstest gegen isolierte PostgreSQL-Testdatenbank

**Umgebung:** PostgreSQL **19.0** (Windows x64), Dienst `postgresql-x64-19` aktiv,
Port 5432 erreichbar; `psql.exe`/createdb unter `C:\Program Files\PostgreSQL\19\bin`
(nicht im PATH, per Vollpfad genutzt). psql-Verbindung als `postgres`
(CREATEDB/Superuser). Bestehende Datenbanken: `postgres`, `template0`, `template1`,
`warxhub` (Produktion) – **unverändert**.

**Testdatenbank:** `warxhub_community_test` neu erstellt (nach einem fehlerhaften
Erstlauf bewusst verworfen und sauber neu aufgebaut; betraf ausschließlich diese
Test-DB). Migrationen **001–008: alle EXIT 0**.
Ergebnis: **9 Community-Tabellen**, **20 Indizes**, **13 Foreign Keys**,
**16 CHECK-Constraints**, **1 UNIQUE-Constraint** (Handle),
Unique-Index `community_profiles_email_lower_idx` auf `lower(email)` korrekt;
50 Tabellen in `core/game_cod/data_intel/game_fortnite`.
**Idempotenz:** 008 erneut ausgeführt → EXIT 0, nur „existiert bereits"-Hinweise,
Tabellenanzahl unverändert 9.

**Gefundener Bug (behoben):** `CommunityMutationsController` war **nicht** im
`CommunityModule` registriert → alle Schreib-Endpunkte (Publish, Rating, Kommentar,
Report, Moderation, Verify-Request, Konto-Löschung) antworteten mit 404.
Nach Registrierung sind alle Routen aktiv und die E2E-Matrix grün.

**E2E (Port 4100, ausschließlich Test-DB, Token-Echo nur dort):**
**38/38 Checks PASS** – Registrierung, Login, Session-Restore, Logout,
Session-Invalidierung, Publish, Rating (Aggregat verifiziert), Favorit, Kommentar,
Report, fremdes Bearbeiten (403), Schreiben ohne Session (401), Mutation ohne
CSRF-Header (403), Moderation ohne Admin (403), Moderation als Admin (HIDDEN →
Detail 404, nicht in Liste, Restore), E-Mail-Verifikation (Token-Einmalnutzung),
Passwort-Reset (Einmalnutzung, alte Sessions widerrufen, neues Passwort),
Profil-Datenschutz (kein E-Mail/Hash), Kontolöschung (Soft-Delete, Session 401,
Login 401, Profil 404), Rate-Limit Login (400 innerhalb 12 Versuche), Cleanup.

**Admin-Bootstrap:** Konto `p17-admin` registriert (201); erster Bootstrap-Lauf
erfolgreich (Rolle `admin`), **weitere Versuche EXIT 2** „An admin already exists.
Bootstrap is permanently closed." → Einmaligkeit bestätigt; kein HTTP-Weg.
Admin-Moderation über die API nachgewiesen (P17-Matrix).

**Test-DB-Zustand (dokumentiert):** profiles=7, davon admins=1 und soft-deleted=2;
builds=1, ratings=1, comments=1, favorites=1, reports=1, sessions=9, Größe 12 MB.
Test-DB bleibt für Wiederholungsläufe bestehen; sie enthält nur synthetische
Testkonten (`*@example.test`).

**Abschlussprüfungen:** Backend-`tsc` 0; Backend-Suite **61 Tests / 59 grün /
0 Fehler / 2 E2E-Skips** (Skips ohne Test-Env); Frontend-`tsc` 0;
ESLint **0 Errors** (1 bestehende `<img>`-Warnung); Produktionsbuild **Exit 0**,
27/27 Seiten.

**Produktion:** keine Migration ausgeführt, keine Schreibzugriffe auf `warxhub`,
`DATABASE_URL` der Anwendung nicht verändert (Test-URL nur pro Testprozess gesetzt),
keine Secrets ausgegeben, kein kostenpflichtiger Dienst.

**Freigabeempfehlung:** Migration 008 ist **nach dem Modul-Fix** bereit für eine
manuelle Freigabe. Vor dem ersten kontrollierten Community-Test: Migration in der
Zielumgebung einspielen, Admin per CLI bootstrappen, Mailversand für Reset/Verify
entscheiden (aktuell bewusst inaktiv), Rate-Limits bei mehreren Instanzen zentralisieren.

## 18. Intel-UI-Refinement

**Ausgangslage:** Die Intel-Seite zeigte drei gleichrangige Hub-Karten, doppelte
Rechte-Hinweise (Header-Badge + News-Block + Statuszeilen) und keine Karte.

**Umsetzung (Frontend only, Backend/Navigation/Rechte-Gate unverändert):**
1. **Eine zentrale Statusmeldung:** ein Status-Chip im Header (LIVE /
   PARTIAL x/y / RECHTE GESPERRT) plus ein Satz; alle Detailwiederholungen entfernt.
2. **Karte dominant:** eigener Layout-Block (2.4fr) mit Raster-Hintergrund,
   Mindesthöhe 420 (Desktop) bzw. 360 (mobil).
3. **Echte Karte über den Provider:** `fetchFortniteIslandMap()` serverseitig;
   bei Freigabe wird `FortniteMapExplorer` (compact) mit echten POIs/Bild gerendert,
   sonst ein **einzelner** Sperrrahmen mit Code + CTAs – **keine Ersatzkarte**.
4. **Kartenfunktionen erhalten:** Suche (`?q=`), POI-Filter, Zoom/Pan, Vollbild,
   Marker/Renderer, Legende kommen unverändert aus dem Explorer.
5. **Arsenal & Shop:** Modul-Tab des bestehenden `FortniteApiLiveSections`
   (Waffen, Item-Shop, Battle Pass, Kosmetik, 3D-Modelle) + direkter Link zur
   Waffen-META.
6. **Stats & Replays:** unverändert im Tab "Stats & Replays" (Spieler-Stats, Events,
   Replay-Analyse) – vorhandene API-Funktionen, kein neuer Endpunkt.
7. **Studio & 3D:** Tab "Studio & 3D" (Marshal/UEFN/UI-Pakete) als Creative-UEFN-Bereich.
8. **Kompakter Rechte-/Datenstatus:** Seitliche "Datenstatus"-Karte mit vier Zeilen
   (Inselkarte, Arsenal & Shop, News & Patchnotes, Creative & UEFN) und einem Hinweis
   auf die Registry; Detailcodes nur in der jeweiligen Ansicht.
9. **Leerraum/Sidebar:** zweispaltiges Layout (Karte + Statuspanel) ab 1180 px,
   darunter einspaltig; die globale rechte Sidebar bleibt unverändert integriert.
10. **Keine Eingriffe** in Navigation, Backend-Architektur, Migrationen oder Rechteprüfungen.

**Bausteine erweitert:** `FortniteMapExplorer` (`compact` – Header ausblendbar),
`FortniteApiLiveSections` (`moduleTabs` – Tab-Auswahl, damit die Karte nicht doppelt
erscheint). Bestehende Aufrufer bleiben unverändert (Default = alle Tabs).

**Messungen (Produktionsbuild, Browser):**
| Viewport | Status-Chips | Statuszeilen | Kartenpanel | Map-Tab doppelt | Overflow |
| --- | --- | --- | --- | --- | --- |
| 1920 | 1 | 4 | ja (Sperrrahmen) | nein | 0 (−15 px Scrollbar) |
| 1366 | 1 | 4 | ja | nein | 0 |
| 390 | 1 | 4 | ja | nein | 0 |

Screenshots gesichtet: 1920 (Desktop-Layout mit Sidebar) und 390 (einspaltig).
**Behoben nach erstem Screenshot:** Sperrrahmen war zu hoch/leer und das Badge
gestreckt → Top-Alignment, Rasterhintergrund, `width: fit-content`, Höhe 420/360.

**QS:** Frontend-`tsc` 0 · ESLint **0 Errors** (1 bestehende `<img>`-Warnung) ·
Produktionsbuild **Exit 0** (27/27 Seiten). Keine Migration, keine neuen Quellen,
keine kostenpflichtigen Dienste.

## 19. Homepage-Integration (bestehendes Design, keine neue Navigation)

**Zuordnung Funktion -> Homepage-Element**
| Homepage-Element | Quelle | Verhalten |
| --- | --- | --- |
| Hero "Zur META" / "Karte ansehen" | /fortnite/meta, /fortnite/map | unverändert korrekt |
| Hero-Panel "Patch-Radar" | /fortnite/intel | vorher "pending", jetzt echter Link |
| META · Beliebte Waffen | fetchFortniteWeapons | Live-Liste, sonst Status RECHTS GESPERRT/NICHT VERFÜGBAR + Retry + Link /fortnite/weapons |
| META · Aktuelle Loadouts | fortnite-loadouts (localStorage) | dynamischer Zähler (2 lokal), Link /fortnite/loadouts |
| META · Waffenwerte | Waffenkatalog/-details | Link /fortnite/weapons, gleicher Status wie Waffen |
| META · Aufsätze & Builds | Community-API | Anzahl öffentlicher Builds oder ehrlich NICHT VERFÜGBAR; Link /fortnite/community |
| Tactical Map (Vorschau) | fetchFortniteIslandMap | dekorative Fake-Karte entfernt; live nur echte Provider-Karte, sonst EIN Sperrhinweis + CTA /fortnite/map |
| Patch-Radar | fetchFortniteMeta | echte Anzahl, Status abgeleitet, Retry refetcht wirklich |
| Community · 4 Karten | Community-API | Teams/Creator ANMELDUNG ERFORDERLICH (bzw. NICHT VERFÜGBAR), Builds mit Anzahl, Share-Links LOKAL VERFÜGBAR |
| Build-Creator | Loadout-Konfigurator | zwei Aktionen auf /fortnite/loadouts, Status LOKAL VERFÜGBAR |
| Profil-Bereich + Header-Button | communityApi.me | echter Login-Zustand (signed-in/signed-out) |
| Sidebar Patch | fetchFortniteMeta | Zähler + Retry |
| Sidebar Karte | fetchFortniteIslandMap | live mit POI-Zahl oder Sperrhinweis |
| Sidebar Community | communityApi.listBuilds | Anzahl oder NICHT VERFÜGBAR |
| Sidebar Gespeicherte Loadouts | fortnite-loadouts | echte Fortnite-Loadouts (vorher Warzone-Guest-Builds, falscher Link) |

**Statuslogik:** neu frontend/src/lib/fortnite-status.ts + i18n home.status.*
(VERFÜGBAR / LOKAL VERFÜGBAR / RECHTLICH GESPERRT / ANMELDUNG ERFORDERLICH / NICHT VERFÜGBAR).
Keine hartcodierten Statuswerte mehr in den Karten.

**Messungen (Produktionsbuild, Browser):**
- 4 META-Karten mit Links /de/fortnite/weapons, /de/fortnite/loadouts, /de/fortnite/weapons, /de/fortnite/community
- Loadout-Zähler DOM = 2 = localStorage 2 (Seed)
- Karte: data-map-live=false, Sperrhinweis vorhanden, 0 Deko-Elemente (.map-point/.map-grid-line)
- Sidebar: patch=error, community=unavailable, savedLoadouts=2, Profil signed-out
- Build-Creator: 2 Links auf /de/fortnite/loadouts; Profil-Sektion vorhanden
- Overflow: 1920/1366 = -15 px (Scrollbar), 390 = 0
- Screenshots gesichtet: 1920, 1366, 390. Behoben: Profil-Mark war bei 390 unsichtbar.

**Ehrlich nicht verfügbar:** Live-Waffen/Shop (Registry gesperrt), echte Karte (Freigabe fehlt),
Community-Interaktionen (Backend/DB nicht bereit), Patch-News (Quelle nicht freigegeben).
Keine Demo-Zahlen, keine Fake-Karte.

**QS:** tsc 0 · ESLint 0 Errors (1 bestehende img-Warnung) · Produktionsbuild Exit 0 (27/27).
Keine Migration, keine neuen Dienste, keine Datenlöschung.

## 20. Echte Fortnite-Inselkarte (lokale Entwicklungsvorschau)

**Quelle:** `https://fortnite-api.com/v1/map` (Registry-ID `fortnite_api_com`).
Geliefert werden **42 POIs** mit echten deutschen Namen (`Unendlichkeits-Tresor`,
`Schneehütte`, `Burdies`, `Bluebell Bluffs` …), Original-Spielkoordinaten,
beide Bildvarianten (beschriftet DE / unbeschriftet) mit **2048 × 2048 px**
und die echten World-Bounds `x −117376 … 76610`, `y −113174 … 86776`
(aus der API-Antwort, nicht geschätzt). Die API liefert **keine Season/Version**
→ `season = null`, UI zeigt „Season unbekannt". Eine zentrale manuelle Version ist
über `FORTNITE_MAP_VERSION` vorbereitet und greift nur, wenn der Provider nichts
liefert (keine erfundene Season).

**Rechte- und Veröffentlichungssteuerung: unverändert.**
`/api/v1/games/fortnite/island-map` bleibt gesperrt (`RIGHTS_NOT_CLEARED`,
`data = null`, `FORTNITE_MAP_PUBLIC_ENABLED` aus, `LIVE_DISPLAY`/`HOST_IMAGES`
nicht freigegeben). Keine öffentliche Auslieferung; Registry `fortnite_api_com`
bleibt `PENDING`.

**Lokaler Entwicklungsmodus (neu, strikt begrenzt):**
- eigener Endpunkt `GET /api/v1/dev/fortnite/island-map` + Bildproxy
  `/api/v1/dev/fortnite/island-map/image?variant=de|blank`
- Freigabe nur wenn **alle drei** Bedingungen gelten: `NODE_ENV=development`,
  `FORTNITE_MAP_LOCAL_PREVIEW=true` **und** Loopback-Request (`127.0.0.1`/`::1`);
  sonst `404` (Route von „existiert nicht" nicht unterscheidbar)
- kein Client-Parameter/Cookie/Query-Flag kann den Modus aktivieren; im
  Produktionsbuild wirkungslos (Frontend prüft `NODE_ENV`, Server ohne Dev-Env 404)
- Bilder werden **nur gestreamt**, nicht gespeichert/weiterverteilt
  (`Cache-Control: no-store`, nur `https`-URLs von `fortnite-api.com`,
  SSRF-Schutz gegen fremde Hosts und Zugangsdaten in der URL)
- ausdrücklich **keine Lizenzfreigabe**, nur technische Lokalverifikation

**Kartenfunktionen (echte Daten, gleiche Quelle und Koordinatenlogik):**
Zoom per Mausrad, Zoom-Buttons, Touch-Pinch, Pan per Maus und Touch, Vollbild,
42 POI-Marker, POI-Suche, Kategorienfilter, Marker-Auswahl, Infofenster mit
echtem POI-Namen, normalisierte **und** Spielkoordinaten, Umschalter
beschriftet (DE) / unbeschriftet, responsive Darstellung. Die Basemap ist exakt
quadratisch im Stage zentriert (Canvas `aspect-ratio 1/1`), damit die Marker
pixelgenau auf der Insel liegen.

**Verknüpfung:** `/de/fortnite/map`, `/de/fortnite/intel` (compact) und die
Homepage-Vorschau nutzen dieselbe Serverfunktion `loadIslandMap()`
(Dev-Vorschau zuerst, sonst öffentliche Rechte-Antwort).

**Browserprüfung (Edge headless über DevTools-Protokoll, 1920/1366/390):**
| Prüfung | Ergebnis |
| --- | --- |
| Basemap geladen | 2048 × 2048, `variant=de` |
| POI-Marker | **42** |
| Marker-Ausrichtung im Canvas | 42/42 innerhalb, Canvas quadratisch |
| 10 POIs angeklickt | 10/10, Infofenster-Name = Marker-Name, Koordinaten sichtbar |
| Suche „Schneehütte" | 1 Treffer (vorher 42) |
| Kategorienfilter | `landmark` 0, `poi` 42 |
| Mausrad-Zoom | 1,00 → 1,25 |
| Pan (Maus) | translate(0,0) → translate(120,72) |
| Touch-Pinch | 1,00 → 2,11 |
| Variantenwechsel | blank ✔ / de ✔ |
| Vollbild | API vorhanden, Vollbild aktiv |
| 1366 / 390 | kein horizontaler Overflow (0 px), Stage 354 × 340 mobil |
| Intel-Seite | echte Karte geladen |
| Homepage-Vorschau | echte Karte geladen |

**Screenshots:** `docs/screenshots/phase20/` –
`01-island-map-de-1920.png`, `02-island-map-poi-markers-1920.png`,
`03-island-map-1366.png`, `04-island-map-mobile-390.png`,
`05-home-map-preview-1920.png`.

**Geänderte Dateien (Phase 20):**
- Backend: `fortnite-map.provider.ts` (Bild-Streaming), `fortnite-island-map.service.ts`
  (lokale Vorschau + Bildauflösung), `fortnite-map-local-preview.ts` (Gate/Loopback/
  URL-Whitelist), `fortnite-map-local.types.ts`, `fortnite-dev-map.controller.ts`,
  `fortnite.module.ts`, `test/fortnite-map-local-preview.spec.ts` (neu),
  `test/fortnite-island-map.spec.ts` (Mock erweitert)
- Frontend: `lib/island-map.ts` (neu), `components/games/FortniteMapExplorer.tsx`
  (Pinch, Varianten, Canvas, Spielkoordinaten, Dev-Badge),
  `app/[locale]/fortnite/map/page.tsx`, `app/[locale]/fortnite/intel/page.tsx`,
  `components/home/TacticalMapPreview.tsx`, `lib/fortnite-map-demo.ts`,
  `app/globals.css`, `messages/de.json`, `messages/en.json`
- Keine Migration, keine Datenlöschung, keine neuen Dienste, keine API-Keys im Frontend.

**Grenzen (bewusst, nicht umgangen):**
- Die Quelle liefert **keine Season/Version** und **keine Nutzungslizenz**; die
  Registry bleibt `PENDING`. Öffentliche Kartenauslieferung ist damit weiterhin
  nicht möglich – der Dev-Modus ist keine Freigabe.
- Kein Bild-Caching, keine Persistenz, keine Weiterverteilung; Bilder werden
  ausschließlich pro Request vom Provider gestreamt.
- Ohne `NODE_ENV=development` + `FORTNITE_MAP_LOCAL_PREVIEW=true` + Loopback
  bleibt die Karte gesperrt (öffentliche Route `RIGHTS_NOT_CLEARED`).

**QS (ohne Dev-Flag, Produktionsbedingungen):** Backend-`tsc` 0 ·
Backend-Suite **65 Tests / 63 grün / 0 Fehler / 2 bestehende E2E-Skips** (ohne Test-Env) ·
Frontend-`tsc` 0 · ESLint **0 Errors** (1 bestehende `<img>`-Warnung) ·
Produktionsbuild **Exit 0**, 27/27 Seiten. Keine Migration, keine Löschung.

**Lokaler Start (nur Entwicklung):**
```
# Backend (Port 4100, damit eine bereits laufende API auf 4000 unberührt bleibt)
cd backend
$env:NODE_ENV="development"; $env:FORTNITE_MAP_LOCAL_PREVIEW="true"; $env:TS_NODE_FILES="true"; $env:PORT="4100"
node --require ts-node/register src/main.ts

# Frontend (Port 3000, zeigt auf die Dev-API)
cd frontend
$env:FORTNITE_MAP_LOCAL_PREVIEW="true"; $env:NEXT_PUBLIC_API_URL="http://localhost:4100/api/v1"
node node_modules/next/dist/bin/next dev -p 3000
```
Aufruf: `http://localhost:3000/de/fortnite/map` – Badge „LOKALE VORSCHAU",
42 POIs, beide Bildvarianten. Ohne die beiden Variablen bleibt die Karte gesperrt.

## 21. Karten-Zoom, POI-Kategorien und Navigation (Fix)

**1. Mausrad über der Karte**
Ursache: `onWheel` in React ist ein **passiver** Listener am Root – `preventDefault()`
wirkungslos, das Rad scrollte zusätzlich die Seite. Lösung: nativer Listener direkt
am Kartencontainer mit `{ passive: false }`, `preventDefault()` nur dort, Cleanup im
Effect; keine globalen Wheel-Listener. Zoom nutzt exp-Faktor
(`deltaY -600 → 1.25`, Trackpad fein), Limits 1–4 und Zoom-Zentrum unverändert.
Mausrad außerhalb der Karte scrollt normal.

**2. POI-Marker**
Die API liefert **kein Kategorie-Feld**, nur `id`, `name`, `location`. Kategorien
werden daher ausschließlich aus dem strukturellen id-Token abgeleitet
(`Athena.Location.POI.*` → Named Location, `Athena.Location.UnNamedPOI.Landmark.*`
→ Landmark) – nie aus dem Namen. Ergebnis: **28 Landmarks, 14 Named Locations**.
Keine Loot-/NPC-/Event-Kategorie wird erfunden (keine solchen Tokens vorhanden).
Visuell: Named Location = blauer Kreis mit Orts-Glyphe, Landmark = violettes
Rauten-Symbol mit Monument-Glyphe; Auswahl = weiß, +35 %, Ring/Glow, z-index oben;
Mobile 26 px Trefferfläche; Legende zeigt **nur tatsächlich vorhandene** Kategorien
mit Zähler (14/28), Filter-Dropdown ebenso.

**3. Navigation**
`AppShell` nutzt jetzt echte Routen statt Homepage-Anker; Scroll-Erkennung in der
neuen Client-Komponente `ShellNav`:
- IntersectionObserver mit Band unter dem Sticky-Header (`-88px / -55%`),
  Auswahl der **untersten** sichtbaren Sektion (Dokumentreihenfolge),
  `scroll-padding-top` berücksichtigt; keine Re-Renders ohne Wechsel
  (state-identische Updates werden verworfen), `popstate` setzt Klick-Zustand zurück.
- Aktiv: Route (direkter Aufruf/Reload/Back/Forward) oder Homepage-Sektion
  (`top→HOME, meta→META, maps/intel→INTEL, community→COMMUNITY, profile→PROFIL`);
  Klick setzt den Punkt sofort, Bottom-Erkennung aktiviert PROFIL.
- Desktop-Rail 6 Einträge (inkl. Profil, Build-Creator), Mobile-Bottom-Bar 5.

**4. Routen (korrigiert)**
| Eintrag | vorher | jetzt |
| --- | --- | --- |
| HOME | `#top` | `/{locale}` |
| META | Route ok, aber Anker-Mix | `/{locale}/fortnite/meta` |
| INTEL | `/{locale}#intel` → Startseite | `/{locale}/fortnite/intel` |
| COMMUNITY | `/{locale}#community` | `/{locale}/fortnite/community` |
| PROFIL | fehlte im Desktop | `/{locale}#profile` |
| Build-Creator | `#build-creator` | `/{locale}/fortnite/loadouts` |

**5. Regressionstests (Edge headless, DevTools-Protokoll) – 24/24 PASS**
| Test | Resultat |
| --- | --- |
| Basemap | 2048×2048 geladen |
| Kategorien Provider | LANDMARK 28, NAMED_LOCATION 14 |
| Marker-Kinds | landmark 28, poi 14 |
| Styles unterschiedlich | violett/2px/Diamant vs. blau/50 %/Kreis |
| Legende = Marker | 14 + 28 = 42 |
| Mausrad über Karte | Zoom 1→1.25, scrollY 53→53 (unverändert) |
| Mausrad außerhalb | scrollY 0→53 (Seite scrollt) |
| Touch-Pinch | 1→2.11 |
| 10 POIs | 10/10 Namen korrekt, Auswahl hervorgehoben |
| 1366 / 390 | Overflow 0, Marker 26 px |
| Rail-Links | 6 Ziele exakt |
| Scroll-Spy | top→home, meta→meta, maps→intel, community→community, profile→profile |
| Direktaufruf | meta/intel/community/map → korrekt aktiv |
| Klickziele (ab Karte) | META→/meta, INTEL→/intel, COMMUNITY→/community, HOME→/de |
| Back/Forward | intel→meta→zurück intel (aktiv intel) → vor meta (aktiv meta) |
| Mobile Links | 5 Ziele inkl. `#profile` |
| Mobile Scroll-Spy | community→community, meta→meta |
| Mobile INTEL | `/de/fortnite/intel` |

**6. Screenshots:** `docs/screenshots/phase21/06…11` (Desktop-Karte mit
Kategorien, Auswahl, 1366, Mobil, Desktop-Navigation bei META, Mobile-Navigation
bei COMMUNITY).

**7. Geänderte Dateien**
- Backend: `fortnite-map.provider.ts` (id-basierte Kategorie), neu
  `backend/test/fortnite-map-category.spec.ts`
- Frontend: neu `components/layout/NavIcon.tsx`, `components/layout/ShellNav.tsx`;
  `components/layout/AppShell.tsx` (echte Routen, Profil-Eintrag);
  `components/games/FortniteMapExplorer.tsx` (passiver Wheel-Fix, Marker-Glyphen,
  Legende/Filter aus echten Daten); `app/globals.css` (Marker-Formen/Farben,
  Legenden-Zähler, Mobilgröße)
- Doku: dieser Abschnitt. Keine Migration, keine Rechteänderung, keine Löschung.

**8. QS:** Backend-`tsc` 0 · Backend-Suite **67 Tests / 65 grün / 0 Fehler /
2 bestehende E2E-Skips** · Frontend-`tsc` 0 · ESLint **0 Errors** (1 bestehende
`<img>`-Warnung) · Produktionsbuild **Exit 0** (27/27). Keine Migration, keine
Rechteänderung. Dev-Vorschau läuft weiter auf API 4100 / Frontend 3000.

**9. Offene Punkte**
- Die Quelle liefert nur zwei strukturelle Kategorien; Loot/NPC/Event-Marker
  erscheinen erst, wenn der Provider solche IDs liefert (nicht erfunden).
- Bestehende `<img>`-ESLint-Warnung (WarxhubLogo) bleibt unverändert.
