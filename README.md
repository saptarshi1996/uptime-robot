# Uptime Robot

A self-hosted uptime monitor, intended mainly for local use: add a URL, check it on a schedule, and get an email when it goes down or recovers.

## Status

Early. Monitors are checked on a schedule, with incidents and down/recovery emails. Slack and Discord webhooks are supported alongside email.

| Part | State |
|---|---|
| NestJS API | `/api/health`, `/api/auth/*`, `/api/monitors` (CRUD, pause, resume, timings, incidents, maintenance), `/api/alerts/webhook`, `/api/status-page`, and the public `/api/heartbeat/:token` and `/api/status/:slug` |
| Worker | Sends email; runs scheduled checks and daily SSL expiry checks |
| Database | Prisma schema and first migration applied |
| Docker Compose | Runs locally |
| UI | Auth and monitors connected to the API; incidents per monitor, loading and error states, verification gating |
| Auth | Register, verify, log in, log out, password reset |
| Monitors | API done: URL validation (SSRF), one scheduler per monitor, pause and resume |
| Checks | `got` probe with DNS, TCP, TLS, first byte and download timings; DOWN after 3 failures |
| Maintenance windows | Planned windows per monitor: failed checks are kept but never count towards DOWN or alerts |
| Status page | One public page per user at `/status/<address>`: chosen monitors' names, state and 24h uptime, plus recent incident times; no addresses or errors |
| TCP and ping checks | TCP connects to host:port with DNS and connect timings; ping uses the system `ping` command (IPv4 only, installed in the Docker image) |
| Heartbeat monitors | A cron job or script calls a private ping address; down if it goes quiet for 1.5 intervals |
| Keyword checks | Optional text the page must contain (case-insensitive, first 1 MB) |
| SSL | Daily expiry check; warning emails (and webhook) at 14 and 3 days before expiry |
| Retention | Raw checks kept 30 days, then rolled up into hourly rows by a daily worker job |
| Incidents, alerts | Incident opens on DOWN and closes on recovery; down and recovery emails, plus an optional Slack or Discord webhook, to verified owners |

## Stack

- **Backend:** TypeScript (ESM), NestJS 12 (on its default Express adapter), Prisma 7, PostgreSQL 18, BullMQ with Redis 8 (`ioredis`), `got`, `zod`
- **Frontend:** React, Vite, React Router, Recharts, plain CSS (dark indigo theme)
- **Email:** Nodemailer to Mailpit locally

## Setup

Node 24, in both `.nvmrc` and the Dockerfile.

```bash
npm run setup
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
npm run up
```

Frontend, in a second terminal:

```bash
npm run dev:client
```

| Service | Address |
|---|---|
| UI | http://localhost:5173 |
| API health | http://localhost:3000/api/health |
| API docs (Swagger) | http://localhost:3000/api/docs |
| Mailpit inbox | http://localhost:8025 |
| Postgres | localhost:5432 (`uptime` / `uptime`, local only) |
| Redis | localhost:6379 |

Vite proxies `/api` to port 3000. A `migrate` service applies migrations before the API and worker start.

## Scripts

Run from the project root.

| Command | Does |
|---|---|
| `npm run setup` | Install both packages, generate the Prisma client, create `.env` if missing |
| `npm run up` | Start the backend stack in watch mode |
| `npm run down` | Stop the stack (data is kept) |
| `npm run logs` | Follow API and worker logs |
| `npm run ps` | List containers |
| `npm run services` | Start only Postgres, Redis and Mailpit |
| `npm run dev:api` | API on the host, watch mode |
| `npm run dev:worker` | Worker on the host, watch mode |
| `npm run dev:client` | Vite dev server |
| `npm run build` | Generate Prisma client and compile to `dist/` |
| `npm run build:client` | Type check and bundle the UI |
| `npm test` | Run the backend tests |
| `npm run typecheck` | Type check the backend, tests included (needs the Prisma client) |
| `npm run lint:client` | ESLint on the UI |
| `npm run check` | Backend type check, tests, UI build and lint |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:migrate` | Create and apply a migration |
| `npm run db:deploy` | Apply existing migrations |
| `npm run db:studio` | Browse the database |

Tests use Vitest and cover the URL guard, alert emails, incident and failure-count logic, and pause and resume. They use in-memory fakes, so they need no database.

## Layout

```
src/                 backend
  main.ts            API entry point
  worker.ts          worker entry point
  app.module.ts      API module
  worker.module.ts   worker module
  config.ts          environment variable validation
  health/            health endpoint
  auth/              accounts, sessions, tokens
  mail/              email queue and sender
  queue/             shared Redis connection
  checks/            scheduler, probe, SSL expiry, queue processor, URL guard (SSRF)
  monitors/          monitors CRUD API
  alerts/            Slack and Discord webhook settings and delivery
  status/            public status page
  prisma/            Prisma module and service
prisma/              schema and migrations
client/src/
  pages/             Auth, Monitors, MonitorDetail, Settings
  components/        Shell, Breadcrumbs, MonitorDialog, PauseButton
  api/auth.ts        auth API calls
  api/http.ts        shared fetch wrapper
  api/monitors.ts    monitors API calls and polling hook
  styles/theme.css   all styling
```

## Roadmap

1. ~~Project setup, Compose, database~~
2. ~~Auth: register, login, logout, email verification, password reset~~
3. ~~Monitors, scheduled checks and timings~~
4. ~~Incidents and down/recovery emails~~
5. ~~Connect the incident list to the API and remove the last sample data~~

Later: domain expiry warnings.
