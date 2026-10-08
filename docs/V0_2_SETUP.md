# V0.2 local database setup

> Historical V0.2 setup and current static baseline. The target runtime migration is
> tracked in WORKPLAN V0.3a and ADR-023; getStaticPaths below is not the future detail contract.

## Prerequisites

Node.js 22.18+ x64 and local PostgreSQL. Create an empty database named
observatory_live in pgAdmin. Configure DATABASE_URL in backend/.env (never commit it).
The user/password must have permission to create tables in that database.
For this local coursework setup the existing postgres account can be used.
This is not a production credentials/deployment decision.

Use the URL template in backend/.env.example. Percent-encode special characters in the
password only; encoding is not encryption. Never post the real URL in chat or logs.

## Setup from the repository root

```powershell
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run db:generate
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
```

Migration files live in backend/prisma/migrations. db:migrate uses Prisma migrate deploy:
it applies committed migrations without resetting data or creating a shadow database.
The migration adds the observatories table and constraints; Prisma also creates its migration
history table. SQL CHECK constraints are maintained in migration SQL because they are not
represented in the Prisma model.

The seed inserts two missing slugs and preserves existing records. It can be rerun.
It is a small development catalogue, not the final provider selection; see SEED_DATA.md.

## Start and verify

Start the backend first:

```powershell
npm --prefix backend run dev
```

In another terminal:

```powershell
npm --prefix frontend run dev
```

Visit /observatories/paranal and /observatories/la-silla on http://127.0.0.1:4321.
The home page remains the V0.1 skeleton; the catalogue UI comes later.

Endpoints:
- GET /health: process liveness, independent of database availability.
- GET /health/database: development/testing database check; absent with NODE_ENV=production.
- GET /api/observatories: array of public observatory records, ordered by slug.
- GET /api/observatories/:slug: public record, or 404 when absent.
- Malformed slugs return 400; unsupported methods return 405; database errors return safe 503.

The backend uses Prisma with its PostgreSQL adapter. A bounded connection pool and timeouts
prevent a failed database from holding a request indefinitely. Raw database errors are not
returned or logged.

## Rendering and builds

Set BACKEND_URL in frontend/.env to the backend URL. This variable is used in Astro
frontmatter, not in browser code. PUBLIC_BACKEND_URL remains the V0.1 development check URL.
Only backend/.env contains DATABASE_URL.

Astro getStaticPaths loads observatories through the backend. Core fields are rendered into
static HTML. The backend and PostgreSQL must be available during a build; a failed fetch
fails the build instead of silently generating an empty catalogue. Already-built pages need
neither service to be read. Rebuild after changing catalogue data.

```powershell
npm --prefix backend run check
npm --prefix backend run test:integration
npm --prefix frontend run check
npm --prefix frontend run build
```

The integration suite starts its own temporary backend processes and checks the real seeded
database, unknown/invalid slugs, rejected POSTs, and a failed database connection on a separate
process. It does not stop PostgreSQL or change existing records.

To inspect rows in pgAdmin Query Tool:

```sql
SELECT id, slug, name, country, latitude, longitude
FROM observatories
ORDER BY slug;
```

## Dependency maintenance

Prisma CLI, client and PostgreSQL adapter are pinned together at 7.10.0.
The generated client is ignored and regenerated before dev/check/build.
TypeScript rewrites .ts imports when compiling backend source and generated code to .js.

Prisma CLI currently brings vulnerable transitive deepmerge-ts and mysql2 versions.
Package overrides select deepmerge-ts 8.0.2 and mysql2 3.24.4; remove/reassess the overrides
when upstream Prisma incorporates fixes. No MySQL database is used.
