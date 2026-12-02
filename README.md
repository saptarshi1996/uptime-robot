# Uptime Robot

A self-hosted uptime monitor, intended mainly for local use: add a URL, check it on a schedule, and get an email when it goes down or recovers.

## Status

Early. Nothing checks any website yet.

| Part | State |
|---|---|
| Express API | `/api/health` only |
| Worker | Placeholder on the `checks` queue |
| Database | Prisma schema and first migration written, **never applied** |
| Docker Compose | Written, **never run** |
| UI | Screens built, running on **sample data** |
| Auth, monitors, checks, alerts | Not built |

## Stack

- **Backend:** TypeScript (ESM), Express 5, Prisma 7, PostgreSQL 18, BullMQ with Redis 8, `got`, `zod`
- **Frontend:** React, Vite, React Router, Recharts, plain CSS (dark indigo theme)
- **Email:** Nodemailer to Mailpit locally (planned)

## Setup

Node version is in `.nvmrc`. Containers currently use Node 24.

```bash
npm install
npx prisma generate
cp .env.example .env
(cd client && npm install)
```

If `docker compose` is not available (Homebrew with Colima):

```bash
brew install docker-compose docker-buildx
mkdir -p ~/.docker/cli-plugins
ln -sfn "$(brew --prefix)/opt/docker-compose/bin/docker-compose" ~/.docker/cli-plugins/docker-compose
ln -sfn "$(brew --prefix)/opt/docker-buildx/bin/docker-buildx" ~/.docker/cli-plugins/docker-buildx
colima start
```

## Run

Backend, from the project root:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --watch
```

Frontend, in a second terminal:

```bash
cd client && npm run dev
```

| Service | Address |
|---|---|
| UI | http://localhost:5173 |
| API health | http://localhost:3000/api/health |
| Mailpit inbox | http://localhost:8025 |
| Postgres | localhost:5432 (`uptime` / `uptime`, local only) |
| Redis | localhost:6379 |

Vite proxies `/api` to port 3000. A `migrate` service applies migrations before the API and worker start.

## Scripts

| Where | Command | Does |
|---|---|---|
| root | `npm run typecheck` | Type check (run `npx prisma generate` first) |
| root | `npm run build` | Generate Prisma client and compile to `dist/` |
| root | `npm run db:migrate` | Create and apply a migration |
| client | `npm run build` | Type check and bundle |
| client | `npm run lint` | ESLint |

There are no tests yet.

## Layout

```
src/                 backend
  server.ts          API entry point
  worker.ts          worker entry point
  app.ts             Express setup
  config.ts          validated environment variables
  db.ts              Prisma client
prisma/              schema and migrations
client/src/
  pages/             Auth, Monitors, MonitorDetail, Settings
  components/        Shell, Breadcrumbs, MonitorDialog, PauseButton
  api/sample.ts      sample data, to be replaced by real API calls
  styles/theme.css   all styling
```

## Roadmap

1. ~~Project setup, Compose, database~~ (written, needs a first run)
2. Auth: register, login, logout, email verification, password reset
3. Monitors, scheduled checks and timings
4. Incidents and down/recovery emails
5. Connect the UI to the API and remove the sample data (screens already built)

Later: Slack/Discord alerts, SSL and domain expiry warnings, keyword checks, heartbeat monitors, TCP and ping checks, maintenance windows, public status pages, hourly rollups.
