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
- [ ] Map library
- [ ] Exact cache tables/schema
- [ ] Deployment platform
- [ ] Final breakpoint
- [ ] Final observatory list
- [ ] Final provider list
- [ ] Whether MPC is retained
- [ ] Whether a complex island needs React/Svelte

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
