# CLAUDE.md

Self-hosted uptime monitor, mostly run locally. See `README.md` for setup, commands, layout, current status and roadmap. Update its Status and Roadmap sections when they change.

## Where we are

- Next: first real run of Docker Compose (`docker compose` was not installed and Colima was not running), then step 2, auth.
- The UI runs entirely on sample data (`client/src/api/sample.ts`, plus the incident row and SSL figure in `MonitorDetail.tsx`).

## Decisions already made

Do not reopen these unless asked.

- NestJS on its default Express adapter, not Fastify. Write everything the Nest way: no direct Express code or `app.use` middleware.
- Prisma 7, not Drizzle. The `prisma` latest tag was an 8.0 release candidate, so stay on 7.
- `got` for checks, for its timing phases.
- PostgreSQL, not MySQL.
- Backend at the repo root, React in `client/` with its own `package.json`. No monorepo layout.
- API, worker, Postgres, Redis and Mailpit run in Compose; Vite runs on the host.
- Mailpit for email now, with no password. Gmail SMTP may come later through environment variables.
- Multiple users with open register and login pages and email verification (invite-only was never decided).

## Design for unbuilt parts

**Auth**
- `argon2` password hashes; sessions in an `httpOnly` cookie, stored hashed in `Session`.
- Verification and reset tokens: random, only the SHA-256 hash stored, expiring (24h verify, 1h reset). The verify page sends a `POST` from a button.
- Lowercase emails. Rate limit login, register and resend. Same reply whether or not an account exists.
- Unverified users cannot create monitors or receive alerts.

**Checks**
- One BullMQ job scheduler per monitor (`monitor-<id>`). Recreate schedulers from Postgres on worker start.
- `got` with `throwHttpErrors: false`, no retries, a timeout, and a fresh connection per probe so timings are real.
- Block private and internal addresses, including after redirects (SSRF).
- Down after 3 consecutive failures opens an incident; recovery resolves it. A partial unique index allows one open incident per monitor.
- SSL expiry via `node:tls`, daily.

**Pause and resume**
- Pause: status `PAUSED`, remove the scheduler, close any open incident without a recovery email.
- Resume: status `PENDING`, failure count 0, recreate the scheduler.

**Email**
- The API only enqueues on a separate `emails` queue; the worker sends with Nodemailer. Remove finished and failed jobs, since they carry raw tokens.
- SMTP auth only when `SMTP_USER` is set. In Compose: `SMTP_HOST=mailpit`, `SMTP_PORT=1025`.

**Data**
- Raw checks kept 30 days, hourly summaries after that.
- `Check.id` is a `BigInt`: convert before returning JSON.

## Code notes

- Both packages are ESM. Backend imports need the `.js` extension.
- Run the backend through the Nest CLI, not `tsx`: dependency injection needs decorator metadata.
- Prisma client is generated into `src/generated/prisma` (not committed). The connection URL is in `prisma.config.ts`.
- The one-open-incident index is hand-written SQL in the first migration. Check that later migrations do not drop it.
- `.nvmrc` is Node 26 but the `Dockerfile` uses Node 24.

## UI rules

- Use the `dark-indigo-theme` skill. Dark only, plain CSS in `client/src/styles/theme.css`, inline SVG icons, no UI or icon library.
- Font is `@fontsource/open-sans` (weights 400-700), not the variable package the skill names.
- Every page has a breadcrumb, a title and a one-line description. Tables have column headers.
- Status is always shown as a word plus colour.
- Vite DevTools was removed on purpose.

## Working here

- Check with `npm run typecheck` at the root and `npm run build && npm run lint` in `client/`.
- The user often has a dev server on port 5173: reuse it, do not start a second one.
- Commit only when asked. Commit messages are wanted as one-liners.
- Keep secrets in `.env`. Never ask for passwords in chat.
