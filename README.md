# Arthur's corner

A personal media review site: movies, shorts, TV, manga, comics, games and books, each with a rating and review. Visitors can browse and filter the catalog. Signed-in users keep a watchlist, mark what they've seen, and can request a personal recommendation list. The UI is in English and French.

Built with Next.js 16 (App Router), React 19, Prisma 7 on Postgres, and Auth.js (Google + email/password). It is self-hosted with Docker Compose behind a Cloudflare Tunnel.

> This Next.js version has breaking changes from older docs. Read `AGENTS.md` before writing code.

## Local development

```bash
cp .env.example .env   # works as-is for the local database; add API keys as needed
npm install
npm run compose        # starts Postgres in Docker and applies migrations
npm run dev            # http://localhost:3000
```

The variables you'll want filled in (all documented in `.env.example`):

| Purpose | Variables |
| --- | --- |
| Sign-in | `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` |
| Adding media | `TMDB_ACCESS_TOKEN`, `TMDB_API_KEY`, `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, `COMIC_VINE_KEY`, `GOOGLE_BOOKS_API_KEY` |
| Review translation | `ANTHROPIC_API_KEY` |
| Email (digest, alerts) | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` |
| Image storage | `IMAGE_STORAGE_DRIVER` (empty = local disk, `r2` = Cloudflare R2) and `R2_*` |

Leave `IMAGE_STORAGE_DRIVER` empty locally unless you mean to write to the real R2 bucket.

To make yourself an admin (unlocks Add media, list editing and the `/admin` pages), sign up, run `npm run promote_admin -- you@example.com`, then sign out and back in (the role is read at sign-in).

## Day-to-day commands

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint, color-literal check, Stylelint |
| `npm run format` | Biome formatting |
| `npm run prisma_migrate` | Create and apply a migration after editing `prisma/schema/*.prisma` |
| `npm run studio` | Prisma Studio |
| `npm run email_dev` | Preview the React Email templates on port 3001 |
| `npm run i18n:fr` | Translate new or changed English UI strings to French (see below) |

The pre-commit hook runs `lint`, `typecheck` and `i18n:check`.

## Translations

English UI strings live in `src/lib/i18n/dictionaries/en.ts`. The French file (`fr.ts`, `fr.lock.json`) is generated: edit `en.ts`, then run `npm run i18n:fr`. Never edit the French file by hand. `CLAUDE.md` covers retranslating and keeping a hand-edited French entry. Admin pages are English only.

## Project layout

```
prisma/schema/          one .prisma file per model area; migrations in prisma/migrations
src/app/                routes (catalog pages, /media/[id], /lists, /account, /admin, /dev)
src/components/         UI and server actions, grouped by feature
src/server/             data ingest per source (tmdb, igdb, …), email, storage, maintenance jobs
src/emails/             React Email templates (weekly digest, alerts, list updates)
src/lib/                shared helpers, i18n, auth utilities
```

## Production

`docker-compose.yml` runs:
- `db`: Postgres
- `migrate`: applies pending migrations, then exits
- `app`: the Next.js server
- `cloudflared`: the tunnel
- `maintenance`: one-off scripts
- `firewall-init`: LAN firewall rules

Deploying means pulling on the host and running `docker compose up -d --build db app`. Name the services explicitly; `migrate` runs first as a dependency of `app`.

Scheduled jobs (backups, cleanups, weekly enrichment) run from the host's crontab through `run-and-notify.sh`. Each run is recorded and shown in `/admin/logs`, which flags failed and overdue jobs. See `src/server/maintenance/cron/README.md` and `crontab.example`. When you change a schedule, also update `cron-schedule.ts`.

The weekly digest is sent from `/admin/digest` (or `npm run weekly_digest`, with `-- retry` to reach only the subscribers a failed send missed). Recommendation-update emails are sent automatically by the app server.
