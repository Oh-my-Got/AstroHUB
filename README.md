# Observatory Live

**Observatory Live** is a web portal for exploring astronomical observatories, their public observation feeds and current observing conditions from home.

The project is coursework for the module **Web Development and User Experience (UFCE4W-30-2, 2026/2027)**.

## Status

V0.3 complete: static public catalogue/detail pages, crawlable navigation and configurable SEO metadata.

Validated stack:

- **Astro + TypeScript** frontend
- **Node.js + TypeScript** backend
- **PostgreSQL** database

The package manager is npm and the ORM is Prisma. Map library, session implementation and deployment target remain open.

## Product concept

The public site is centred around a vertically scrolling home document:

1. Hero section
2. Interactive observatory map
3. Observatory catalogue grid

Public observatory detail pages provide stable catalogue information plus dynamic widgets such as observing conditions, live-feed status and user favourites.

The visual design uses a persistent star-field background. Hero-only planet artwork is a separate transparent asset layer that scrolls away with the hero.

## Core principles

- Stable public content must not depend on third-party APIs being available.
- External APIs are accessed through the backend.
- API widgets fail independently.
- The map is enhanced by an accessible text alternative.
- Mobile and wide layouts may expose the same capability differently.
- No catalogue page autoplays many livestreams.
- Public observatory content should be SEO-friendly and prerenderable.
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
PUBLIC_BACKEND_URL in frontend/.env must match the backend address. Restart after environment changes.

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
Architecture decisions are recorded in `docs/DECISIONS.md`.

## Coursework source

`Web_Development_Coursework.docx`

The coursework requires a frontend/backend web application with user session management, external API integration through the backend, responsive design, SEO, database communication and recognised UI/UX practices. The module outcomes also explicitly cover accessibility, usability testing and web security.

## V0.3 rendering and SEO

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
After building, npm run preview serves the static output; stop backend and disable browser
JavaScript to verify home -> catalogue -> detail navigation. Data updates require a new build.
