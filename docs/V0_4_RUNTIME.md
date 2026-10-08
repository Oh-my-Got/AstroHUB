# V0.4 runtime detail and known feeds

## Startup

The user approved the official @astrojs/node standalone runtime on 2026-10-07.
Keep the existing separate Astro frontend and Node backend. No deployment host has been selected.
See the [official adapter documentation](https://docs.astro.build/en/guides/integrations-guide/node/).

From the repository root, after configuring backend/.env as in V0_2_SETUP.md:

~~~powershell
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
npm --prefix backend run check
npm --prefix backend run build
~~~

Seed now generates the Prisma client automatically. Migration is additive and does not
reset the database. Repeated seed preserves existing observatories, feeds and enabled flags.

In frontend/.env, retain PUBLIC_BACKEND_URL for the development health check and add:

~~~dotenv
BACKEND_URL=http://127.0.0.1:3001
SITE_URL=
~~~

BACKEND_URL is server-only and is read by the running SSR process as well as builds.
DATABASE_URL belongs only in backend configuration. Set SITE_URL to the trusted public
HTTP(S) origin before publishing; leave it blank locally for noindex/blocked robots.
SITE_URL is build configuration and requires rebuilding when it changes.

Start the backend in one terminal:

~~~powershell
npm --prefix backend start
~~~

In another terminal build and start Astro:

~~~powershell
npm --prefix frontend run check
npm --prefix frontend run build
$env:HOST = '127.0.0.1'
$env:PORT = '4321'
npm --prefix frontend start
~~~

Open http://127.0.0.1:4321/observatories/paranal/. Development still uses the existing
npm --prefix backend run dev and npm --prefix frontend run dev commands.
Production start serves both dist/client static assets and dist/server runtime routes;
serving dist/client alone cannot serve detail pages.

## Freshness and failures

Home and the legacy catalogue remain prerendered in this slice. The catalogue and sitemap
are snapshots at build time: new/deleted slugs require rebuilding to refresh these lists.
A new valid detail URL works immediately without rebuilding; all core fields, known enabled
feeds and title/description metadata are read from PostgreSQL through the backend per request.
No core cache or stale-core fallback is introduced. Detail HTML and API reads use no-store.
Sitemap lists runtime URLs from the public catalogue without generating detail HTML files.

The frontend bounds the complete core fetch, including body parsing, to eight seconds.
Backend pool connection and statement timeouts remain three and five seconds respectively.
Invalid/missing slugs give 404; core outage, timeout or invalid mandatory payload gives 503.
Errors have noindex, no canonical, safe messages, retry/back links and no fabricated Retry-After.
A valid empty feeds array is HTTP 200 with an explicit empty state.

Known feeds are SSR links with title, provider and type. Availability remains unknown.
No weather/status/session endpoint, player, iframe, media or provider SDK is requested in
V0.4. Optional providers are outside the core path; following a source link is an ordinary
user-initiated navigation and works without JavaScript. Live-provider integration is deferred.
The basic existing navigation is retained; the shared shell migration belongs to V0.5.

## Verification commands

With migrations and seed applied and the backend built/running:

~~~powershell
npm --prefix backend run test:integration
npm --prefix frontend run check
~~~

From frontend/ check production SEO with and without a configured origin:

~~~powershell
$env:SITE_URL = 'https://observatory-live.example'
npm run build
node scripts/verify-seo.mjs https://observatory-live.example
npm run test:ssr
npm run test:database-ssr
$env:SITE_URL = ''
npm run build
node scripts/verify-seo.mjs
npm run test:ssr
npm run test:database-ssr
~~~

The .example origin is only a test fixture. The local-mode commands assume SITE_URL is
also absent/blank in frontend/.env. test:ssr starts a controlled backend and production
Astro; test:database-ssr uses backend/.env and the built backend to verify the whole chain.
Database tests create uniquely named temporary records and remove only their own fixtures.
Public HTML tests use no browser JavaScript: names, descriptions, metadata and source hrefs
must exist in the response; no player/media/script/preconnect is allowed in detail HTML.
Controlled optional endpoints never finish; successful core HTML must not request them.

## Verification results

Verified 2026-10-07 on the local PostgreSQL database and production standalone Astro build:

- Additive migration deploy passed. Seed passed twice without duplicate sources; existing
  records/IDs remain intact. Seed now generates its required Prisma client automatically.
- Backend TypeScript check/build passed; six integration tests passed: real seeded reads,
  public feed fields, missing/invalid slugs, read-only methods, safe DB outage, persistence,
  feed updates/filter/order/isolation, uniqueness, FK, URL constraint and cascade cleanup.
- Astro check passed with zero errors/warnings/hints. Production build passed with explicit
  static home and no prerendered detail files.
- SEO output verification passed with the fixture origin and with no SITE_URL. Runtime
  tests passed in both modes: title/description/social metadata in initial HTML, trusted
  canonical without query/request-host data, and noindex/noncached real error responses.
- Controlled production SSR passed: core/feed links without JavaScript, empty sources,
  core updates without rebuild, invalid feed/core/JSON/wrong slug, 404, 503, headers/body
  timeout bounded to eight seconds, backend outage and static-page survival. Optional
  endpoints deliberately never respond and are never called; no player/media requests
  are initiated by the detail HTML.
- Real PostgreSQL -> backend -> production Astro test passed in both SEO modes: a record
  added after build/start is immediately reachable; name/description/metadata and new feed
  links update without rebuild; disabling a feed changes HTML; deleting the record gives
  404; stopping backend gives 503 and home remains 200. Temporary fixtures were removed.
- Scoped git diff --check passed. No live-provider integration or V0.5 implementation added.

The Verify/Exit gates for V0.4 are satisfied. V0.5 is the next active slice, not started.
