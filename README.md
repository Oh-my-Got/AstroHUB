# AstroHUB

**AstroHUB** (formerly Observatory Live) is a web portal for exploring astronomical observatories, their public observation feeds and current observing conditions from home.

The project is coursework for the module **Web Development and User Experience (UFCE4W-30-2, 2026/2027)**.

## Status

Implemented baseline: V0.1–V0.3. V0.4 adds runtime observatory detail, known feed persistence/source links and request-time SEO.
See [runtime startup and freshness](docs/V0_4_RUNTIME.md).
V0.5 shared shell/navigation is implemented and verified; measured thresholds/fallback were approved by the user.
See [shell verification](docs/V0_5_SHELL.md).

Target architecture updated 2026-10-06 (later slices remain pending): static home with
`#home`, `#explore`, `#observatories`; runtime SSR detail and `/account`; deferred React map,
shared cards/aggregate reads, CSS aspect-ratio navigation and container-query density.
V0.6 prerendered discovery and shared catalogue cards are implemented and verified; see [home verification](docs/V0_6_HOME.md). V0.7 observing conditions and persistent cache are implemented and verified; see [conditions verification](docs/V0_7_CONDITIONS.md). V0.8 deferred React/Leaflet map and responsive textual navigation are implemented and verified; see [map verification](docs/V0_8_MAP.md). V0.9 core account/authentication is complete; recent-authentication security hardening is deferred. See [auth verification and setup](docs/V0_9_AUTH.md). V0.10 favorites persistence, shared controls and SSR account list are implemented and verified; see [favorites verification](docs/V0_10_FAVORITES.md). V0.11 YouTube status/cache and explicitly activated player are implemented and verified; see [stream verification](docs/V0_11_STREAMS.md). Final catalogue population remains V0.12.

Validated stack:

- **Astro + TypeScript** frontend
- **Node.js + TypeScript** backend
- **PostgreSQL** database

The package manager is npm and the ORM is Prisma. Leaflet and PostgreSQL/Prisma sessions are selected (ADR-026/027); deployment target remains open.

## Product concept

The public site is centred around a semantic home document with native scrolling in the shared shell’s main:

1. Hero section
2. Interactive observatory map
3. Observatory catalogue grid

Public observatory detail pages provide stable catalogue information plus dynamic widgets such as observing conditions, live-feed status and user favourites.

The visual design uses a persistent star-field background. The approved visual contract is [Visual Design Architecture](docs/VISUAL_DESIGN_ARCHITECTURE.md). D1 defines shared tokens and typography; D2 replaces the existing hero artwork with a vintage satellite.

## Core principles

- Stable public content must not depend on third-party APIs being available.
- External APIs are accessed through the backend.
- API widgets fail independently.
- The map is enhanced by an accessible text alternative.
- Mobile and wide layouts may expose the same capability differently.
- No catalogue page autoplays many livestreams.
- Home is prerendered; detail core/metadata and account state use runtime SSR in the target architecture.
- Shared shell has an auto-sized navigation row and one native-scroll main, with a short-height document-scroll fallback.
- Sessions exist for meaningful user features, especially favourites.

## Planned repository structure

```text
observatory-live/
├── README.md
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── DECISIONS.md
│   ├── REQUIREMENTS_TRACEABILITY.md
│   └── TESTING_AND_FAILURES.md
├── frontend/
├── backend/
├── database/
├── .env.example
└── .gitignore
```

## Development

Prerequisite: Node.js 22.18+ **x64**, with npm. Use a new terminal after installing Node.js.

Follow [V0.2 database setup](docs/V0_2_SETUP.md) to create the database, set DATABASE_URL and run migrations/seed. Install dependencies and copy local configuration only on first setup (from the repository root):

```powershell
npm --prefix frontend ci
npm --prefix backend ci
Copy-Item frontend/.env.example frontend/.env
Copy-Item backend/.env.example backend/.env
```

Keep existing local .env files when repeating setup.

Start each service in a separate terminal:

```powershell
npm --prefix backend run dev
npm --prefix frontend run dev
```

Open http://127.0.0.1:4321. The development page displays the backend connection result.
The backend health endpoint is http://127.0.0.1:3001/health and returns {"status":"ok"}.
Use 127.0.0.1 consistently: the backend permits the exact FRONTEND_ORIGIN from backend/.env.
PUBLIC_BACKEND_URL in frontend/.env must match the backend address for the development check.
BACKEND_URL is also required for server-only build/runtime core reads. Restart after environment changes.

Verification:

```powershell
npm --prefix backend run check
npm --prefix backend run build
npm --prefix frontend run check
npm --prefix frontend run build
Invoke-RestMethod http://127.0.0.1:3001/health
```

Stop the backend and reload the frontend: the development status must report unavailable
within five seconds, while the project heading remains visible. Restart and reload to recover.
Production static output contains the project heading without the development status panel.
Run the compiled backend with npm --prefix backend start.

V0.2 setup and database commands: [local database guide](docs/V0_2_SETUP.md). External providers, accounts and visual design remain future work.

## Documentation

The source of truth for product scope is `docs/PROJECT_SPEC.md`.
Architecture decisions are recorded in `docs/DECISIONS.md` (current migration: ADR-021–024).

Detailed contracts:

- [Home](docs/HOME_PAGE_ARCHITECTURE.md)
- [Navigation and shared scroll shell](docs/NAVIGATION_ARCHITECTURE.md)
- [Runtime observatory detail](docs/OBSERVATORY_DETAIL_ARCHITECTURE.md)
- [SSR account, Google and sessions](docs/ACCOUNT_ARCHITECTURE.md)

## Coursework source

`Web_Development_Coursework.docx`

The coursework requires a frontend/backend web application with user session management, external API integration through the backend, responsive design, SEO, database communication and recognised UI/UX practices. The module outcomes also explicitly cover accessibility, usability testing and web security.

## V0.3 rendering and SEO — implemented baseline before SSR migration

Open /observatories/ to browse the text catalogue. Production HTML works without JavaScript.
Backend and PostgreSQL must run during a build; already-built pages do not require them.

Set SITE_URL in frontend/.env to the real public HTTP(S) origin before publishing, then rebuild.
Leave it blank locally: canonical is omitted, robots blocks crawling and the sitemap is empty.
The .example domain used below is a test fixture only, not a deployment setting.

From frontend/, with the backend running, verify both modes in PowerShell:

```powershell
npm run check
$env:SITE_URL = 'https://observatory-live.example'
npm run build
node scripts/verify-seo.mjs https://observatory-live.example
$env:SITE_URL = ''
npm run build
node scripts/verify-seo.mjs
```

The local-mode commands assume SITE_URL is also blank/absent in frontend/.env.
These V0.3 instructions are historical static-build evidence. Current production startup
uses npm run start and requires backend/PostgreSQL for runtime detail. Home/catalogue and
sitemap remain build snapshots; detail changes require no rebuild. See [V0.4 runtime guide](docs/V0_4_RUNTIME.md).

## V0.12 catalogue

The original 12-observatory catalogue and its verification are documented in [V0.12](docs/V0_12_CATALOGUE.md). The current catalogue contains nine YouTube video sources followed by Siding Spring, Sutherland and Teide. `npm --prefix backend run db:catalogue` previews the import, `npm --prefix backend run db:catalogue -- --apply` applies it, and `db:seed` uses the same current selection. Rebuild the frontend after catalogue changes.
