# WARxHUB

WARxHUB is an open-source gaming community platform. It brings live game
data, tactical maps and community tools together in one place, built and
maintained by a single developer.

> Status: active development. The project is growing in public; expect
> rough edges and breaking changes while the platform takes shape.

## What it does

- **Live game data** – backend modules that sync and cache data from game
  APIs (currently focused on Fortnite: maps, news, playlists, weapons,
  cosmetics and player stats), with configurable cache lifetimes per data
  type.
- **Tactical maps** – interactive map views for planning and exploring
  in-game locations.
- **Community platform** – a multilingual (i18n) web frontend for the
  WARxHUB community.
- **Admin tooling** – editorial review and admin controls for managing
  synced content and data sources, including license checks for external
  data feeds.

## Tech stack

| Part     | Stack                                                              |
|----------|--------------------------------------------------------------------|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, next-intl       |
| Backend  | NestJS 11, TypeScript, Swagger, class-validator                    |
| Database | PostgreSQL (migrations in `database/migrations`)                   |

## Repository layout

```
frontend/   Next.js web app (App Router, i18n)
backend/    NestJS API (game data sync, caching, admin)
database/   PostgreSQL migrations
docs/       Architecture and module status notes
```

## Getting started

You need Node.js 20+ and a PostgreSQL database.

### Backend

```bash
cd backend
npm install
cp .env.example .env   # fill in your own values, never commit .env
npm run start:dev
```

The API reads its configuration from environment variables; see
`backend/.env.example` for everything that can be set, including optional
game API keys. Without API keys the server still starts; the affected live
data modules simply stay inactive.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:3000.

## Contributing

Issues and pull requests are welcome. Please keep changes focused, describe
what you changed and why, and never include secrets, API keys or personal
data in code, commits or issues.

## License

MIT – see [LICENSE](LICENSE).

Game names, artwork and data belong to their respective owners. WARxHUB is
an unofficial community project and is not affiliated with Epic Games,
Activision or Electronic Arts.
