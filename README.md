# Observatory Live

**Observatory Live** is a web portal for exploring astronomical observatories, their public observation feeds and current observing conditions from home.

The project is coursework for the module **Web Development and User Experience (UFCE4W-30-2, 2026/2027)**.

## Status

Planning and project setup.

Validated stack:

- **Astro + TypeScript** frontend
- **Node.js + TypeScript** backend
- **PostgreSQL** database

The exact package manager, ORM/query layer, map library, session implementation and deployment target have not yet been selected.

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

Development commands will be added after the frontend/backend packages and package manager are initialized.

Expected local services:

- Node.js
- PostgreSQL
- Git
- Browser DevTools

Optional GUI tools:

- pgAdmin or DBeaver for database inspection
- Bruno/Postman for API testing

## Documentation

The source of truth for product scope is `docs/PROJECT_SPEC.md`.
Architecture decisions are recorded in `docs/DECISIONS.md`.

## Coursework source

`Web_Development_Coursework.docx`

The coursework requires a frontend/backend web application with user session management, external API integration through the backend, responsive design, SEO, database communication and recognised UI/UX practices. The module outcomes also explicitly cover accessibility, usability testing and web security.
