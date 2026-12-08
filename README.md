# Slightly Heroic

Semi-idle, side-view RPG. npm workspaces monorepo.

```
apps/
  mobile/      Expo (SDK 58) + Expo Router, Skia, Reanimated, Zustand
  api/         NestJS + Prisma 7 + Postgres
packages/
  combat/      Pure TypeScript, deterministic combat engine (seeded RNG, timestamped events)
  game-data/   Static content: heroes, enemies (later items, abilities, dungeons)
  shared/      Types shared by mobile and API
```

## Setup

```bash
npm install            # also builds packages/* (postinstall) and generates the Prisma client
npm run db:up          # Postgres in Docker on port 5440
cp apps/api/.env.example apps/api/.env
```

`.npmrc` sets `legacy-peer-deps=true`: npm 11 crashes ("edgesOut") resolving vitest's peers otherwise.

## Day to day

```bash
npm run dev:packages   # rebuild packages/* on change (apps consume their dist/)
npm run api:dev        # API on :3000, seeds dev@slightly-heroic.local + Sir Placeholder
npm run mobile         # Expo dev server on :8093 (Expo Go / dev build)
npm run web            # Expo web on :8093 (combat playground at /combat)
npm test               # combat engine + API tests
npm run typecheck
```

Dev endpoints (disabled in production): `GET /dev/character`, `GET /dev/battle/:seed`.
The same seed produces the same battle on the client and the server.

## Deploying

- **API:** build from the repo root (`npm ci && npm run build -w @slightly-heroic/api`);
  the shared packages are built by `postinstall`. Run `node apps/api/dist/main.js`.
- **Mobile:** Expo detects the workspace and configures Metro automatically.
  Run EAS commands from `apps/mobile`.

## Docs

- [Combat graphics spec](docs/graphics-spec.md): the brief for the combat art pass.
