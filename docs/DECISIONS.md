# Observatory Live — Architecture Decision Log

Use this file for concise Architecture Decision Records (ADRs).

For new decisions, include:

- **Status**
- **Context**
- **Decision**
- **Alternatives considered**
- **Reason**
- **Consequences**

Do not rewrite an accepted decision silently. Add a superseding decision if the project changes direction.

---

## ADR-001 — Project domain: Observatory Live

**Status:** Accepted

### Context

The coursework requires a web application demonstrating frontend/backend development, external API integration through the backend, database communication, sessions, responsive design, SEO and UI/UX practices.

### Decision

Build **Observatory Live**, a curated portal of astronomical observatories, public observation feeds and current observing conditions.

### Alternatives considered

- space mission/launch explorer;
- Spotify/playlist-oriented application;
- generic astronomy dashboard.

### Reason

Observatory Live naturally supports:

- meaningful relational database entities;
- public SEO-friendly pages;
- external API enrichment;
- user favourites/sessions;
- interactive map UI;
- graceful degradation;
- varied responsive/accessibility decisions.

### Consequences

The project must manage heterogeneous feed types and provider reliability, but external data can remain enrichment rather than the sole source of page content.

---

## ADR-002 — PostgreSQL as primary database

**Status:** Accepted

### Context

The application has strongly related entities such as users, observatories, feeds and favourites. Coursework clarification requires at least three database tables.

### Decision

Use **PostgreSQL**.

### Alternatives considered

- SQLite;
- MySQL/MariaDB;
- MongoDB.

### Reason

PostgreSQL provides:

- relational integrity;
- foreign keys and constraints;
- indexes;
- production-style multi-user server database behaviour;
- optional JSONB if provider payload retention is useful;
- future PostGIS support if genuine geospatial queries emerge.

### Consequences

Local PostgreSQL service/configuration is required.
PostGIS is not included unless a real need appears.

---

## ADR-003 — Node.js + TypeScript backend

**Status:** Accepted

### Context

The backend is primarily HTTP/database/API aggregation work.

### Decision

Use **Node.js + TypeScript** for the backend.

### Alternatives considered

- Python + Django;
- Python + FastAPI.

### Reason

The project is I/O-heavy and benefits from:

- TypeScript across frontend/backend;
- straightforward async external API calls;
- shared conceptual models;
- a large Node web ecosystem.

### Consequences

A concrete server framework, validation library, session solution and ORM/query layer still need explicit selection.

---

## ADR-004 — Astro + TypeScript frontend

**Status:** Accepted

### Context

Most public observatory content is stable and SEO-relevant, while only selected components require client-side interaction.

### Decision

Use **Astro + TypeScript**.

### Alternatives considered

- React + Vite SPA;
- Next.js;
- Node template SSR.

### Reason

Astro matches the intended rendering model:

- stable content prerendered/server-rendered;
- interactive map/weather/live/favourites isolated as islands;
- low client JavaScript by default;
- clean separation from the dedicated Node backend.

### Consequences

If the UI evolves into a large globally stateful application, this decision must be re-evaluated rather than forcing all state through many islands.

---

## ADR-005 — Separate frontend and backend responsibilities

**Status:** Accepted

### Context

The coursework explicitly expects frontend and backend functionality, and the selected stack uses Astro plus Node.

### Decision

Keep frontend and backend as clear project areas/services.

### Reason

This makes it easy to demonstrate:

- backend API boundary;
- database access;
- external API access through backend;
- session/security responsibility;
- frontend rendering responsibility.

### Consequences

Deployment should ideally avoid unnecessary cross-origin complexity.

---

## ADR-006 — Stable core data lives in PostgreSQL

**Status:** Accepted

### Context

The site must remain useful when external APIs fail.

### Decision

Observatories and known feed definitions are first-class PostgreSQL data.

External APIs only enrich the catalogue.

### Alternatives considered

- generate the catalogue entirely from external APIs;
- hardcode observatories in JSON.

### Reason

This improves:

- reliability;
- meaningful database integration;
- SEO/prerendering;
- predictable routing;
- control over curated data quality.

### Consequences

The project needs a seed/import/update process for curated observatory records.

---

## ADR-007 — External APIs are accessed through the backend

**Status:** Accepted

### Context

This is a coursework requirement and protects API secrets.

### Decision

API metadata/status/conditions calls go through the Node backend.

### Clarification

The actual third-party media player may be embedded directly in the browser when provider rules require/allow that. The backend is not a video CDN/proxy.

### Consequences

Backend adapters, validation, caching and failure handling are required.

---

## ADR-008 — Open-Meteo as primary dependable API requirement coverage

**Status:** Accepted as current plan

### Context

Livestream providers can be unstable and quota-sensitive.

### Decision

Use Open-Meteo observing/weather conditions as a clear backend external API integration.

YouTube/live status is an additional integration.

### Reason

This avoids making the coursework's API requirement depend solely on a volatile live-media provider.

### Consequences

Conditions data needs normalization, caching and stale/error states.

---

## ADR-009 — Feed is a generic domain entity

**Status:** Accepted

### Context

Observatories expose heterogeneous public resources, not only YouTube livestreams.

### Decision

Model feeds generically with types such as:

- `VIDEO_STREAM`
- `LIVE_IMAGE`
- `ALL_SKY`
- `EVENT_STREAM`
- `OBSERVATORY_CAM`

### Consequences

Frontend uses feed renderer/adapters rather than a single `youtube_url` field.

---

## ADR-010 — Home is a normal vertical document

> Current applicability (2026-10-06): Clarified by ADR-022: native scrolling uses main, with document-scroll accessibility fallback.

**Status:** Accepted

### Context

The desired design resembles consecutive full-screen sections but must remain usable and robust.

### Decision

Use normal document scrolling with sections:

1. hero;
2. map;
3. observatory grid.

Down arrows are regular anchor links with smooth-scroll enhancement.

### Alternatives considered

- tab-replacement navigation;
- scroll-jacking/slideshow behaviour;
- SPA page transitions.

### Reason

Normal scrolling is more robust, accessible, SEO-friendly and mobile-friendly.

### Consequences

Transitions remain visual enhancement only.

---

## ADR-011 — Persistent background, separate hero planet layer

**Status:** Accepted

### Decision

The star/space background belongs to the stable site shell.

Hero planets are separate transparent assets scoped to the hero.

### Reason

This supports the intended seamless visual design while keeping stable layout independent from hero decoration.

### Consequences

Hero assets can be independently optimized/reflowed/removed at narrow sizes.

---

## ADR-012 — Responsive navigation changes position by layout width

> Current applicability (2026-10-06): Superseded by ADR-022: aspect-ratio placement and container-query density.

**Status:** Accepted

### Decision

One navigation component:

- wide layout: fixed top;
- narrow layout: fixed bottom.

### Reason

Top navigation uses wide horizontal space well; bottom navigation improves thumb reach on narrow touch layouts.

### Consequences

- reserve content space for the fixed nav;
- support bottom safe-area;
- final breakpoint chosen from real layout testing.

---

## ADR-013 — Tablet is not a separate hardcoded device mode

> Current applicability (2026-10-06): Clarified by ADR-022: navigation placement uses aspect ratio; density/content fit remain separate.

**Status:** Accepted

### Decision

Responsive behaviour follows available width/content fit, not device names or user-agent detection.

### Consequences

A portrait tablet may use narrow/bottom navigation and the same device in landscape may switch to wide/top navigation.

---

## ADR-014 — Map has a textual alternative

**Status:** Accepted

### Decision

- narrow layout: visible observatory list accompanies the map;
- wide layout: equivalent list remains available via dropdown/list toggle.

### Reason

Supports:

- motor accessibility;
- keyboard access;
- screen-reader-compatible navigation;
- graceful fallback if map JS fails.

### Consequences

The text list and map must share the same source data to avoid divergence.

---

## ADR-015 — No autoplay stream catalogue

> Current applicability (2026-10-06): Tightened by ADR-023: detail players require explicit activation.

**Status:** Accepted

### Decision

Catalogue cards use static previews/placeholders.

Real players load only on detail pages or after explicit user intent.

### Reason

Avoid:

- high bandwidth;
- heavy iframe count;
- unnecessary third-party requests;
- poor performance;
- accessibility/privacy issues.

### Consequences

Thumbnail/provider usage terms must be checked.

---

## ADR-016 — User sessions are justified by favourites

**Status:** Accepted

### Context

The public catalogue itself does not require authentication, but the coursework requires session management.

### Decision

Keep public browsing anonymous.
Use authenticated sessions for favourites and minimal account state.

### Consequences

Do not inflate the project into a complex profile/account system.

---

## ADR-017 — Independent failure domains

**Status:** Accepted

### Decision

Core page, weather, livestream status, map and user actions fail independently where possible.

### Rules

- API failure is not equivalent to negative status;
- partial successes should be preserved;
- stale labelled cache is acceptable where useful;
- avoid an all-or-nothing aggregate request when independent responses exist.

### Consequences

Backend and frontend both need explicit status/error models.

---

# Open decisions

The following decisions are intentionally unresolved:

- [x] Package manager: npm (ADR-018)
- [x] V0.1 HTTP server: built-in node:http (ADR-018)
- [x] ORM/query layer: Prisma (ADR-019)
- [ ] Runtime validation library
- [ ] Session library/store
- [x] Map library: Leaflet 1.9.4 (ADR-026, user-approved 2026-10-07)
- [ ] Exact cache tables/schema
- [ ] Deployment platform
- [ ] Measured navigation density thresholds and short-height fallback (placement fixed by ADR-022)
- [ ] Final observatory list
- [ ] Final provider list
- [ ] Whether MPC is retained
- [x] React for the deferred home map (ADR-021); other islands require justification
- [ ] SSR adapter/runtime
- [ ] Session TTL, rotation interval and recent-authentication window
- [x] Independent bounded provider-cache refresh mechanism (ADR-025, user-approved 2026-10-07)

When each is resolved, add an ADR instead of silently editing this list.

## ADR-018 — V0.1 package manager and HTTP server

**Status:** Accepted by the user on 2026-09-23.

### Decision

Use npm with separate frontend and backend package manifests and committed lockfiles.
Use Node.js built-in node:http for the V0.1 GET /health endpoint; no HTTP framework is needed.
Astro remains the frontend. TypeScript 5.9.3 is used for type checking and backend compilation.
Node 22.18+ can execute the backend's erasable TypeScript directly during development.

### Alternatives considered

pnpm and an Express backend. Neither is required for this one-route skeleton.

### Consequences

Each package is installed and run separately. Runtime dependencies remain small.
Astro and its check tooling are dependencies that must be maintained and audited through npm.
Use Node.js x64: the installed x86 runtime could not load the current Astro bundler.
Service-local ignored .env files configure the backend URL and allowed frontend origin.
The health request and its success/failure status are development-only.
This does not select a deployment target or any later database/session integration.

## ADR-019 — Prisma for the PostgreSQL catalogue

> Current applicability (2026-10-06): Rendering subsection superseded by ADR-023; Prisma decision remains accepted.

**Status:** Accepted by the user on 2026-09-23.

### Decision

Use Prisma 7.10.0 with its PostgreSQL driver adapter and the existing local PostgreSQL 18.
Keep schema and committed SQL migrations in backend/prisma; no separate migration framework.
Use migrate deploy to apply the initial migration without a shadow database or reset.
The seed adds missing Paranal and La Silla records without overwriting existing rows.

### Alternatives considered

The smaller pg + SQL-only option was proposed; the user explicitly selected Prisma.

### Consequences

The model provides typed queries; generated client code must be regenerated and compiled.
CLI/client/adapter versions are pinned together. Parameterized Prisma model queries handle slugs.
Database credentials stay in backend/.env. Runtime errors return generic 503 responses.
The initial migration includes coordinate, slug, URL and non-empty text CHECK constraints.
Migration SQL is authoritative for CHECK constraints not expressible in the Prisma schema.
CLI transitive dependency security overrides are documented in V0_2_SETUP.md.

### V0.2 rendering choice

Keep the existing Astro static output. getStaticPaths obtains core data from the backend API;
no PostgreSQL driver or credentials enter the frontend. Builds require backend/database access,
fail visibly if unavailable, and must be repeated when core data changes. Generated detail pages
remain readable without backend availability or client JavaScript.
This is the minimal approach for V0.2; V0.3 rendering/SEO work remains unchecked.

## ADR-020 — V0.3 static rendering and SEO

> Current applicability (2026-10-06): Rendering/catalogue-route provisions superseded by ADR-021 and ADR-023; retained as V0.3 implementation history.

**Status:** Accepted implementation decision, 2026-09-24.

Keep Astro static output. Catalogue and detail pages load PostgreSQL-owned data only
through the backend during build; detail routes use getStaticPaths. Builds fail on
backend errors rather than silently rendering an empty catalogue. Rebuild when data changes.
Already-built public pages and navigation work without the backend or browser JavaScript.

PageHead centralizes titles, descriptions and canonical links. All HTML routes use trailing
slashes. The plain-text catalogue provides crawlable links from the home page to every detail.
This is navigation/SEO scope, not the card grid or visual shell planned in later tasks.

SITE_URL in frontend/.env or the build environment specifies the public HTTP(S) origin.
No deployment provider or real domain is selected. When unset, omit canonical links, add
noindex/nofollow, disallow crawling in robots.txt and emit an empty sitemap.
When set, canonical URLs and sitemap entries share Astro.site, robots.txt allows crawling
and references the sitemap. Before publishing, set the real origin and rebuild.
A build environment variable takes precedence over the local .env value.

Generate robots.txt and sitemap.xml through Astro static file endpoints, with no new
dependency. The sitemap lists home, catalogue and backend-sourced detail routes only.
Reference: https://docs.astro.build/en/guides/endpoints/

Verification: Astro check has zero diagnostics; production builds and the SEO output verifier
pass with and without SITE_URL. Chrome with JavaScript disabled verified the full navigation
path on the static preview while the backend was stopped.


## ADR-021 — Static home, shared cards and aggregate reads

**Status:** Accepted target architecture, 2026-10-06; implementation pending.

### Context

HOME_PAGE_ARCHITECTURE.md replaces the separate catalogue destination and defines resource/data ownership.

### Decision

Prerender `/` with `#home`, `#explore`, `#observatories`, complete text navigation and grid.
Use one public embedded dataset and a near-viewport React map island. Home/account share
presentation-only Grid/Card. Page owners aggregate cache and favourite reads; no per-card
fetch, polling or provider fan-out. Home cache reads do not refresh providers. Preserve
safe returnTo/hash and pending desired favourite state through authentication.

### Alternatives considered

Separate catalogue page, eager map, per-card requests and duplicate favourite-card components.

### Reason

Keeps crawlable HTML, predictable resource loading and constant request count as cards grow.

### Consequences

Replace links to the legacy catalogue with `/#observatories` and redirect its old URL.
Home catalogue changes require rebuild; cache enrichment is optional at build. Keep private
data outside shared build/cache. Independent cache refresh mechanism remains to be selected
without introducing unapproved worker infrastructure. Supersedes ADR-020's catalogue-route provision.

## ADR-022 — CSS navigation and one native scroll root

**Status:** Accepted synchronization decision, 2026-10-06; V0.5 implemented and verified, measured values approved by the user 2026-10-07.

### Context

New navigation contract separates placement from density; page contracts previously mixed
fixed deck insets/document scrolling with an auto-sized shell.

### Decision

Use viewport aspect ratio for placement: width >= height is top/wide, portrait is bottom.
Use named inline-size container queries for density, in one DOM with no responsive JS.
Follow the ordered density states, wide geometric centre, portrait equal slots and 44px targets.

Adopt the navigation document's preferred viewport-height Grid shell. Deck occupies an
auto row; main occupies `minmax(0, 1fr)` and is the only native scroll root. Give main an
accessible name, keyboard scrolling and skip link. Count safe areas once. A measured CSS
short-height fallback restores common document scrolling, retaining placement and logical
focus order, when deck leaves too little height. Never run two page scroll roots at once.
Only home may use proximity snap; detail/account use none. Anchors target the active root
without doubling deck offsets. Section content grows freely.

### Alternatives considered

Width-based placement, JS density, duplicated DOM, fixed deck with approximate spacers,
and document scrolling as the default on all routes.

### Reason

Auto sizing handles wrapped navigation without runtime measurement or hidden content and
provides one shared scroll contract for all pages.

### Consequences

Supersedes ADR-012 and clarifies ADR-010/013. Measure density/height thresholds rather than
inventing numbers. Verify direct anchors, back/history, no-JS, keyboard, safe areas, long
content, 200% text zoom and 400% page zoom. Fixed means persistent in the shell, not a CSS
fixed overlay with guessed height. Fallback accessibility takes priority over persistence.
### Approved measured values — 2026-10-07

The user approved the measured navigation density and height fallback values after V0.5
implementation and browser verification. Query thresholds D1–D5 are 48.25 / 46.75 / 44.25 /
36 / 27.5rem for wide, and 62.5 / 61.5 / 59 / 23 / 19rem for portrait. Structural reflow
starts below 25.5rem wide and 18rem portrait. At viewport height <=36rem, document scroll
replaces main scroll without changing placement or density rules. These are measured project
values, not device breakpoints or WCAG prescriptions. Measurements and rationale are in
[NavigationDeck.measurements.md](../frontend/src/components/NavigationDeck.measurements.md);
acceptance evidence is in [V0_5_SHELL.md](V0_5_SHELL.md).


## ADR-023 — Runtime detail core and activation-only media

**Status:** Accepted target architecture, 2026-10-06; implementation pending.

### Context

OBSERVATORY_DETAIL_ARCHITECTURE.md requires new/updated observatory records to be available without rebuild.

### Decision

SSR `/observatories/[slug]` with `prerender = false`, no `getStaticPaths`, compatible SSR
adapter and bounded backend core loading. Invalid/missing slug is 404; unavailable or
invalid core is 503; optional enrichment failure preserves 200. Render core and metadata
before independent weather/status/session enhancement. Load player/SDK/iframe/media only
after explicit activation; no scroll/hover/idle/preconnect shortcut. Keep known source links.

### Alternatives considered

Static detail generation, client-only core fetching and awaiting all providers before HTML.

### Reason

Request-time core stays current while optional provider latency cannot delay the page.

### Consequences

Supersedes ADR-019's rendering subsection and ADR-020's static-detail strategy; tightens
ADR-015. Home stays prerendered. Runtime detail now depends on backend/database availability.
Retain SITE_URL/trailing-slash/canonical policy; generate detail metadata per request,
noindex errors and exclude account from sitemap. Detail URLs may be listed from the public
catalogue independently of prerendering; document sitemap refresh policy during migration.
Runtime choice approved by the user on 2026-10-07: the existing official @astrojs/node
adapter in standalone mode. Astro and the Node backend run as separate processes; this
does not select a deployment host or session implementation. Runtime startup and catalogue
freshness policy are documented in V0_4_RUNTIME.md. V0.3 checks remain historical evidence.

## ADR-024 — Unified SSR account, Google identity and revocable sessions

**Status:** Accepted target architecture, 2026-10-06; implementation pending.

### Context

ACCOUNT_ARCHITECTURE.md replaces separate account pages and expands login scope to Google.

### Decision

SSR `/account` with `#account` and `#favorites` in both anonymous/authenticated states.
Password login/register and Google login/linking share this page. Identify Google by verified
unique sub, never auto-link by email. Permit setting only the first password for Google-only
users after recent authentication. Use verified OIDC flow with PKCE/state/nonce and explicit intent.

Store hashed opaque session tokens server-side, with finite month-scale expiry, atomic
rotation and lineage-wide revocation. POST logout and account forms work without JS;
CSRF/ownership checks and private/no-store responses are mandatory. Session-store failure
returns 503 rather than anonymous. Fetch owner-scoped favourites in one JOIN/aggregate
plus optional cache batch; shared cards never call providers. Removal is idempotent with
rollback/focus recovery; 401 clears stale personal presentation.

### Alternatives considered

Separate account routes, client session bootstrap, auto-link by email and self-contained
long-lived tokens without server revocation.

### Reason

One server-rendered source of account truth supports usable no-JS forms, meaningful
favourites and explicit ownership of linked identities.

### Consequences

Google is in scope; other social providers, recovery/reset, account merge, Google unlink/
replacement and device-management UI remain excluded. Library/store and numerical session
TTL/rotation/recent-authentication settings remain open and must be recorded before code.
Acceptance tests include OAuth replay/conflict, session rotation/logout races, no-JS forms,
aggregate query counts, mutation rollback and safe returnTo/pending intent.
## ADR-025 — V0.7 persistent conditions cache and bounded in-process refresh

**Status:** Accepted by the user on 2026-10-07 before implementation.

Use a timer in the existing Node backend: initial cycle at startup, then every 15 minutes. Each non-overlapping cycle processes at most 20 observatories sequentially, continuing from the last ID and wrapping after the final batch. No queues, worker service or infrastructure dependency. A single backend instance owns this mechanism; a future multi-instance deployment needs coordination before enabling multiple timers.

Persist normalized weather, coordinates, retrieval/expiry timestamps and failed-attempt backoff in PostgreSQL. Weather freshness is 15 minutes after successful retrieval, consistent with the provider's [15-minute current model data](https://open-meteo.com/en/docs). Preserve the model's valid time independently from retrieval time; describe the data as modelled weather. Failure never advances successful timestamps; retain valid stale data with its original time. Use 5/10/20/30-minute failure cooldown and per-observatory single-flight shared by detail and timer. Changed coordinates invalidate old cache.

`GET /api/observatories/:slug/conditions` may refresh expired/missing data. `GET /api/conditions/cache` is an aggregate read of existing cache only and never calls providers. Astro build may read that optional cache once; browser gallery reads it once near visibility and patches enrichment fields only. Core detail SSR does not await weather. Tests disable the startup timer and use controlled providers; `CONDITIONS_REFRESH=disabled` disables only the timer for local diagnostics.

[Open-Meteo terms](https://open-meteo.com/en/terms) permit educational/non-commercial use with attribution and rate limits. Display provider attribution and CC BY 4.0. A full timer consumes at most 1,920 requests/day before cache hits; repeated detail calls share fresh data/backoff. No live-feed provider integration is included.
## ADR-026 — V0.8 Leaflet map inside the deferred React island

**Status:** Accepted by the user on 2026-10-07 before implementation.

Use stable Leaflet 1.9.4 with the official Astro React integration. React owns island lifecycle and controls; Leaflet is imported only after the near-Explore trigger. No React-Leaflet wrapper or clustering dependency is needed. Read the existing embedded public catalogue once; never request coordinates again or duplicate the dataset in island props.

Use public OpenStreetMap raster tiles with visible attribution, browser-default caching/referrer behaviour and no tile prefetch/offline download. [Leaflet stable release](https://leafletjs.com/download.html) and [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) were checked on 2026-10-07. Automated tests intercept tiles locally, including error cases, rather than exercising public servers with pan/zoom bots.

Keep ordinary prerendered location/detail links outside the island. Narrow layouts show a visible list; wide layouts retain native disclosure. Disable scroll-wheel zoom and default touch dragging so the map does not capture page scroll. Explicit interaction controls enable drag/pinch/keyboard panning; Escape disables interaction. Controls have accessible names and visible focus; motion is disabled. Nearby markers can share a safe DOM popup containing all detail links and an explicit zoom action. Library, hydration or tile failure remains local to the map.

## ADR-027 — V0.9 server authentication

**Status:** Session/store and timing choices approved by the user on 2026-10-08.

Use the existing PostgreSQL/Prisma boundary, Node crypto opaque 256-bit tokens, SHA-256 token hashes, fixed 90-day absolute expiry, rotation every 7 days and a 10-minute recent-authentication window. Constants live in backend/src/auth-config.ts. No extra session framework/store is needed. A lineage row lock serializes rotation, revocation and sensitive changes. Periodic rotation permits a 30-second predecessor overlap without minting another successor or extending expiry; sensitive rotation retires all predecessors immediately. Logout revokes the lineage even when presented an old/expired token. Late response cookies remain invalid after revocation.

Use Argon2id via node-argon2 (64 MiB, 3 iterations, parallelism 1), a 12-character minimum and 1024-byte maximum, no trimming of passwords. Normalize email by trim/lowercase with an ASCII syntax policy; retain dots and plus suffixes. Database unique constraints and a check requiring at least one login method enforce identity invariants. Use dummy Argon2 verification for unknown/no-password users.

Use openid-client with PKCE, single-use DB state, browser binding, nonce, issuer/audience/expiry and explicit signature verification. Google login, explicit linking and reauthentication are distinct server intents. Link/reauth record both user and session lineage; changing or revoking the initiating session rejects callback. Google email never links identities. Reauthentication requests the documented auth_time claim with select_account and accepts only the linked subject with provider authentication within the approved 10-minute window. Missing/stale auth_time fails closed; the user must sign in at Google again and retry. Actual provider behavior remains a live acceptance check once OAuth credentials are configured.

Astro handles same-origin HTML POST/303 and runtime account SSR; backend alone accesses PostgreSQL and OAuth secrets. Public home/detail retain neutral account navigation rather than fetching personal state. Private account/auth responses are no-store. Production requires HTTPS, __Host- cookies, Secure/HttpOnly/Lax/Path=/; loopback development uses unprefixed cookies without Secure. A separate HttpOnly random browser cookie binds CSRF digests and OAuth state; mutations additionally require exact Origin. Account uses same-origin Referrer-Policy so browser POST retains Origin; OAuth callback uses no-referrer. The current single backend process applies a bounded 60/minute transport-peer auth limit; behind the Astro proxy this is an aggregate cap. Multi-instance deployment needs a shared rate limiter before production scaling.

V0.9 retains a validated desired-add observatory ID on the session; it does not create favorite records. V0.10 owns consumption, DB existence checks and favorite UI. Current authenticated favorites text describes the unavailable feature rather than asserting a DB-backed empty list.

References checked 2026-10-08: [Argon2](https://github.com/ranisalt/node-argon2), [openid-client signature checks](https://github.com/panva/openid-client/blob/main/docs/functions/enableNonRepudiationChecks.md), [Google OIDC parameters](https://developers.google.com/identity/openid-connect/reference).


## ADR-028 — V0.11 YouTube status and activation boundary (2026-10-13)

User approved YouTube for the first provider. Use known video IDs with videos.list (one quota unit per request), no channel search/scraping. Only backend reads YOUTUBE_API_KEY. Fresh status TTL is 15 minutes; stale data expires completely after 24 hours. Persist normalized status only, never video/audio or remote thumbnails. A sequential batch of at most 20 feeds runs every 15 minutes independently of visits; detail enrichment can refresh the same deduplicated entry. Home/account only read an aggregate cache. Single-process provider guard limits starts to 30/minute, 4,000/day and backs off globally after API errors; deployment across processes needs coordinated quota management.

Player SDK and iframe load only after explicit activation, with autoplay disabled, normal YouTube controls/branding, source links and local errors. No player in cards. Preserve HTTP Referer identifying the app. No claims of live provider acceptance without a configured key and a real feed check. Final catalogue selection remains V0.12.

References checked 2026-10-13: [videos.list](https://developers.google.com/youtube/v3/docs/videos/list), [video fields](https://developers.google.com/youtube/v3/docs/videos), [player API](https://developers.google.com/youtube/iframe_api_reference), [minimum functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [data policies](https://developers.google.com/youtube/terms/developer-policies). Stored API metadata is cleared after 24 hours (stricter than the documented 30-day maximum). Public deployment still requires the applicable terms/privacy disclosures and a correctly restricted API key.

## ADR-029 — V0.12 curated geographical selection (2026-10-14)

User approved the revised [12-observatory list](V0_12_CATALOGUE.md): 10 countries, nine northern sites and three southern sites, including Siding Spring in Australia. Prioritize geographical diversity; retain same-country sites only with substantial separation and prefer regular streams for comparable locations. Camera pages are not labelled continuous video without evidence.

Versioned backend seed material records factual provenance and media constraints; PostgreSQL remains the application source of truth. Insert-only core/feed import preserves manual edits and disabled feeds. Two explicit guarded adjustments retire Paranal from the public selection and correct only the historical La Silla coordinate pair. A `listed` boolean controls discovery/sitemap, not access: retained detail URLs and favorites continue to work. No deletion or cascading loss of user favorites. Mont-Megantic uses an accessible official reserve camera page after the original site failed HTTPS validation.


## ADR-030 — Explicit identity confirmation (2026-10-18)

User approved replacing the Google auth_time dependency with explicit application-level confirmation. Google-only users must complete a separate browser/session-bound reauth flow with prompt=select_account; the verified returned sub must match the existing googleSub. Only this intent marks authenticatedAt now, rotates the session and permits first-password creation for ten minutes. Ordinary Google login never grants or renews this permission, even if auth_time is present. Account selection does not guarantee Google credential re-entry; this is the accepted confirmation policy, not a claim of provider-forced reauthentication.

Password accounts must re-enter their current password when starting each Google link flow, even with a recent session. The callback remains bound to the initiating user and session lineage, rejects an identity owned by another user or a conflicting existing sub, and rotates the session after linking. State/nonce/PKCE/signature checks, one-use flow expiry, CSRF and conditional first-password writes remain required. No email-based automatic linking. Google Session age claims configuration is no longer an acceptance dependency for this design.

## ADR-031 — AstroHUB name and visual foundation (2026-10-18)

User renamed Observatory Live to **AstroHUB** and requested the first visual implementation slice. AstroHUB is the current interface and metadata name; historical milestone evidence retains its original name. D1 implements shared design tokens, serif display / sans-serif UI typography, surface rules and accessible control states. Composition, approved background and vintage satellite integration remain D2; Detail/Account composition remains D3 and final visual QA remains D4. No stack, route or deployment decision changes.


## ADR-032 — Open detail player on entry (2026-11-24)

User-approved: initialize the first supported video player when entering an observatory detail page, independently of status enrichment. Keep autoplay disabled and do not move focus on automatic initialization or failure. Source switching, retry, close and no-JavaScript source links remain available. Catalogue/cards never load players.

Supersedes the explicit-activation-only detail media boundary in ADR-023 and ADR-028. Historical V0.11 verification records describe the previous behavior.


## ADR-033 — Refresh visible catalogue status (2026-11-24)

To fix live badges remaining unknown after the backend refresh or a detail visit, reread the aggregate cache once per minute after gallery activation while the document is visible. Back off on errors up to 15 minutes and refresh on history-cache restoration. Reads remain cache-only, shared and independent of card count; this supersedes the one-read-per-page-lifecycle restriction. Unsupported source links are not presented as YouTube status entries. The bounded backend refresh checks for new/expired feeds every minute while preserving the 15-minute provider TTL, single-flight and error backoff.

The detail iframe loads independently of its optional monitoring SDK. A slow SDK or ready timeout keeps the iframe available; explicit provider errors retain local recovery. Restore an active player after history-cache navigation without moving focus or enabling autoplay.


## ADR-034 — Minimal detail media and weather UI (2026-11-25)

User-requested: remove Open/Close player controls, ready instructions and the playback footer explanation. Automatically embed the first supported feed; other sources remain links. Preserve local error feedback and page reload recovery. Weather timestamps appear when hovering the numeric values on wide screens, or tapping values on narrow/touch screens, with keyboard access preserved. This replaces the source-switching/close controls described in ADR-032.


## ADR-035 — Shared compact observatory cards (2026-11-25)

User-approved reference applies to the universal home/favorites grid. Reuse favorite controls, placeholder, normalized conditions and aggregate cache. Add public source title/provider/type summaries to both aggregate reads to derive compact descriptions without copying long link names. Use local SVG country flags because Windows renders regional-indicator emoji as initials. Use one fresh-status aggregate badge, cloud bands and freshness wording documented in HOME_PAGE_ARCHITECTURE.md. Do not infer current Live from a source title, stale cache or provider failure; do not infer overall observing quality solely from cloud percentage.


## ADR-036 — Map controls, selection and single-world rendering (2026-11-25)

User-requested map refactor keeps Leaflet/OSM and deferred React. Separate the vertical zoom/world controls from the explicit lock toggle; retain page scrolling, Escape and 44px hit areas. Synchronize selection between marker, picker and compact information panel; hover/focus tooltips do not select. Use integer zoom, non-repeating bounded tiles and matching ocean background. The vector atlas is a failure fallback, not a competing overlay. Replace individual country panels with one native disclosure index and shared background at all widths, superseding ADR-026's always-visible narrow-list presentation.

## ADR-037 — Static frontend editorial registry (2026-11-27)

User-approved: store optional displayName, description, locationDetail, cameraLabel and streamDescription in validated JSON keyed by existing observatory slugs, with optional private-to-the-build review metadata. PostgreSQL remains authoritative for functional catalogue data; existing API descriptions/names remain unchanged and provide presentation fallbacks. One server/build resolver supplies detail pages and the shared home/favourites/map dataset. Editorial data cannot create routes, bypass core failures or change publication rules.

Camera labels are authored display strings, not classifications or feed entities. No schema/API changes, CMS, additional runtime dependencies or research-specific fields. ALMA's existing copy is transferred as legacy content without invented provenance. Editorial changes require frontend rebuild/deployment; new backend records still work through fallback. Validation is local; inventory membership and factual review remain separate. This clarifies ADR-006 and the core-only metadata wording in ADR-023 without changing their functional data or failure boundaries. See [contract, workflow and blank template](EDITORIAL_CONTENT.md).


## ADR-038 — Recurring YouTube programmes without schema changes (2026-11-29)

User-authorized scope: resolve the approved Everest all-sky and Harrow NIGHT programmes using the existing backend and StreamCache. A recurring Feed keeps its identity and a validated `recurring:<slug>` embed reference; its stable source URL is the known channel directory. The changing, verified video ID is optional JSON cache data, not a catalogue identity or a new column. Fixed-video and Twitch feeds retain their existing semantics.

One backend process shares live-channel discovery every 30 minutes and batched verification every 15 minutes, with persisted discovery/backoff and coalesced concurrent requests. Current Data API documentation budgets search separately: normal load is 48 searches/day and up to 96 videos.list calls/day for the channel, not per source or visitor. No-active, restricted, ambiguous and failed states never select archived/unrelated fallback players. Scheduled status is recognized if a known candidate transitions to upcoming; future scheduled sessions are not proactively searched.

Only fresh verified live references may initialize a recurring player. Expiry or unavailable resolution clears the player; the stable channel directory remains accessible. Existing background refresh and detail enhancement own refresh; no scheduler/service/dependency/schema is added. Discovery can lag a new session by 30 minutes and ending detection by the 15-minute status TTL. Multi-process deployment would need additional shared locking/quota coordination and is not selected here.
