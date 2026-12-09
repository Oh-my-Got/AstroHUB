# Current development and verification guide

 Commands below are for the repository root unless a package directory is
specified. They describe operator actions; database setup is separate from application startup.

## 1. Prerequisites and installation

Use Git, npm and Node **>=22.23.5 <23**, x64 (`.node-version`: 22.23.5). Verify `node --version`
before installing. PostgreSQL 18 was used for disposable integration verification; PostgreSQL
client utilities must be on PATH for the database examples. Existing verification was on Windows;
Linux browser system dependencies and other platforms need their own acceptance checks.

```powershell
node --version
npm --version
npm --prefix backend ci
npm --prefix frontend ci
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

Keep existing local configuration. Never commit secrets or place them in `PUBLIC_` variables.
Use the committed lockfiles; do not treat an unpinned package upgrade as a setup repair. The root
`.env.example` is guidance only; application configuration is service-local or environment-injected.

## 2. Configuration

| Service/setting | Current use |
|---|---|
| Backend `DATABASE_URL` | PostgreSQL connection; use a dedicated role, URL-encode password characters |
| Backend `HOST`, `PORT` | Development defaults `127.0.0.1`, `3001` |
| Backend `FRONTEND_ORIGIN` | Exact browser origin; local `http://127.0.0.1:4321`, no trailing slash |
| Frontend `BACKEND_URL` | Server-only backend reads at build and runtime; local `http://127.0.0.1:3001` |
| Frontend `SITE_URL` | Blank locally for noindex/no canonical/empty sitemap; explicit matching HTTPS origin for production build and startup |
| Frontend `PUBLIC_BACKEND_URL` | Retained example setting; current frontend source does not consume it and has no old development connection panel |
| Backend `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google web client; redirect URI is `FRONTEND_ORIGIN` + `/auth/google/callback/` |
| Backend `YOUTUBE_API_KEY` | Optional backend-only YouTube status API key; blank disables YouTube status refresh, not all source links |
| Backend `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | Optional backend-only Helix app credentials for channel status and fresh previews |
| Backend `CONDITIONS_REFRESH=disabled` | Optional suppression of independent weather refresh |
| Backend `STREAM_REFRESH=disabled` | Optional suppression of independent stream maintenance |

Use `127.0.0.1` consistently for local origins/cookies. Restart services after environment changes.
Open-Meteo weather and supported third-party embeds remain external network operations unless
mocked/disabled. Disabling provider timers does not disable session cleanup. Do not copy real keys
into verification exports. See [production startup](PRODUCTION_STARTUP.md) for stricter requirements.

## 3. Fresh development database

Only for a deliberately new local database. Choose different names if these already exist; do not
reset/drop an existing database or run test fixtures against it. With an authorized local PostgreSQL
administrator (adjust the administrator username if needed):

```powershell
createuser -h 127.0.0.1 -U postgres --login --pwprompt astrohub
createdb -h 127.0.0.1 -U postgres --owner=astrohub observatory_live
```

Enter passwords interactively. Edit **backend/.env** so `DATABASE_URL` uses that database and role;
replace the example placeholders locally. Then:

```powershell
npm --prefix backend run db:generate
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
```

`db:generate` generates the Prisma client; it does not migrate or seed. `db:migrate` runs
`prisma migrate deploy` using `backend/prisma.config.ts`, the schema and ordered migration directory.
There are **eight checked-in migrations as of 2026-12-02**; future source revisions may add more.
`db:seed` runs the catalogue import with apply enabled; it requires backend `.env` because the seed
entry explicitly loads it. It does not create authentication test users or a production admin.

For an existing database, take an appropriate backup and review migrations/catalogue changes before
applying them. The generic catalogue importer preserves existing records/IDs and reports drift;
the live import also retires/re-lists configured slugs. It is not a general overwrite of existing
editorial fields. A seed is a **write**, not a readiness probe. Review the default catalogue plan:

```powershell
npm --prefix backend run db:catalogue
# Only after reviewing the plan and intentionally authorizing data changes:
npm --prefix backend run db:catalogue -- --apply
```

`--starlapland`, `--expansion` and `--recurring` select targeted maintenance operations in
`catalogue-command.ts`; they are not required for a normal fresh seed. Rebuild public frontend
snapshots after intentional catalogue changes. Source-manifest counts in the README do not prove
that an existing database has been migrated/imported to match.

## 4. Local start and build

In separate terminals:

```powershell
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open `http://127.0.0.1:4321`. Backend `/health` is liveness; `/health/database` is available only
outside production and tests database access. There is no development connection-status panel.
The backend and database must be available for public builds and runtime detail/account reads.

```powershell
npm --prefix backend run check
npm --prefix backend run build
npm --prefix frontend run check
npm --prefix frontend run build
```

Backend `precheck`/`prebuild` generate Prisma types automatically. Frontend `check` generates Astro
types; run it before direct TypeScript checks. Frontend `prebuild` validates editorial JSON.
A frontend build requires stable catalogue reads; optional cache failures are allowed, core failure
is not. `npm start` is **production-only**, not a local HTTP preview shortcut. A real production
launch needs the [production contract](PRODUCTION_STARTUP.md), including build/runtime origin parity.

For the Windows HTTPS demo, use the [on-demand deployment guide](ON_DEMAND_DEPLOYMENT.md) and its separate private machine configuration.

## 5. Isolated verification prerequisites

Do not run a wildcard test command: several suites create/delete users and catalogue fixtures.
For database-free checks, export a committed revision to a **new** directory without local `.env`,
installed dependencies or generated output. PowerShell example:

```powershell
$verificationRoot = Join-Path $pwd ('test-results/verification-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path $verificationRoot) { throw 'Choose a new verification directory' }
New-Item -ItemType Directory -Path $verificationRoot | Out-Null
git archive --format=zip --output="$verificationRoot/source.zip" HEAD
Expand-Archive -LiteralPath "$verificationRoot/source.zip" -DestinationPath "$verificationRoot/source"
Set-Location "$verificationRoot/source"
$env:DATABASE_URL = 'postgresql://fixture:unused@127.0.0.1:1/fixture'
$env:ASTRO_TELEMETRY_DISABLED = '1'
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run db:generate
```

Stop on any command failure. The deliberately unusable fixture URL is not an application database.
Do not replace it with a real connection for the allowlist below. Avoid sharing a frontend
`node_modules` junction between exports: use private dependency files for reproducibility. Keep all generated results local and ignored.

In the isolated **frontend** directory, provision the browser separately from npm installation:

```powershell
node node_modules/playwright/cli.js install chromium
```

On Linux, `install --with-deps chromium` also installs OS dependencies where authorized. The
locked Playwright version is 1.65.1. Set `PLAYWRIGHT_BROWSERS_PATH` consistently during install and
execution if using a custom browser directory. The isolated player/map/weather suites use bundled
Chromium unless `TEST_BROWSER_CHANNEL` selects an installed browser. The older editorial integration
suite explicitly requires installed Google Chrome; not all legacy browser scripts share the same
server, channel or database prerequisites.

## 6. Database-free verification allowlist

From the isolated **backend** directory:

```powershell
npm run check
npm run build
node --test test/auth-return.test.mjs test/auth-google.test.mjs test/conditions.test.mjs test/streams.test.mjs test/production.test.mjs
```

These selected auth tests mock discovery/tokens or database boundaries. This does not authorize
running `test/auth.test.mjs`, `test:auth`, `test:favorites` or database integration scripts against
the fixture URL or the application database.

From the isolated **frontend** directory, run sequentially to avoid shared Astro cache/build races:

```powershell
npm run check
node node_modules/typescript/bin/tsc --noEmit --incremental false
npm run validate:editorial
node --test test/catalogue.test.mjs test/map-data.test.mjs test/card-presentation.test.mjs test/editorial.test.mjs test/conditions.test.mjs test/request-body.test.mjs test/production.test.mjs
node --test --test-concurrency=1 test/weather-refresh.test.mjs test/map-resilience.test.mjs
npm run test:home-build
npm run test:browser:isolated
node --test --test-concurrency=1 test/request-body-http.test.mjs test/editorial-integration.test.mjs
```

Leave `PHASE_D_BASELINE`, `PHASE_D_DETAIL_BASELINE` and `PHASE_E_MAP_BASELINE` unset for acceptance.
Those flags reproduce defects only against earlier source revisions. Leave `TWITCH_LIVE_CHECK`
unset for mocked player tests. These commands create local fixture servers/build artifacts; they
are not live provider or deployed TLS acceptance. The expected failed build in the home-build
suite is an asserted core-outage scenario, not an unexplained regression.

Database-backed authentication, favourites, identity and maintenance tests require a separately
initialized **disposable** PostgreSQL cluster, explicit connection overrides and cleanup. Use the [release verification procedure](RELEASE_VERIFICATION.md), including its database
name/port/opt-in guards; do not relax guards to target existing data.
There is no single `npm test` command that safely runs every repository test.

## 7. Verification boundaries

Unit, build and fixture browser results do not certify live OAuth, current stream availability, all operating systems/browsers, backups on a production host or deployment. The release procedure retains per-command evidence locally. There is no single `npm test` command that safely runs every repository test.
