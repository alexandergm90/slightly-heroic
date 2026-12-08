# Slightly Heroic — API

The backend for **Slightly Heroic**, built with [NestJS](https://nestjs.com) (TypeScript, ESM), PostgreSQL and [Prisma 7](https://www.prisma.io).

The game client lives in the sibling repo `slightly-heroic-client`.

## Requirements

- Node.js 22+
- Docker (for the local Postgres)

## Getting started

```bash
cp .env.example .env      # local config
npm install               # also generates the Prisma client
npm run db:up             # start Postgres in Docker (port 5440)
npm run start:dev         # API on http://localhost:3000
```

Check it's alive: `GET http://localhost:3000/health` returns `{"status":"ok","database":"up"}`, or 503 if the database is unreachable.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Run the API in watch mode |
| `npm run build` / `npm run start:prod` | Build to `dist/` and run it |
| `npm run db:up` / `npm run db:down` | Start / stop the local Postgres container |
| `npm run db:migrate` | Create and apply a migration after changing `prisma/schema.prisma` |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm run prisma:generate` | Regenerate the Prisma client |
| `npm test` / `npm run test:e2e` | Unit / e2e tests (Vitest) |
| `npm run lint` | Lint with oxlint |

## Project layout

```
prisma/schema.prisma   database schema (no models yet)
prisma.config.ts       Prisma CLI config (reads DATABASE_URL from .env)
src/main.ts            app entry point
src/app.module.ts      root module
src/prisma/            PrismaService (global, uses the pg driver adapter)
src/health/            GET /health
src/generated/         generated Prisma client (gitignored)
docker-compose.yml     local Postgres 17
```
