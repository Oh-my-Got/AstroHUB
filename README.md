# AstroHUB

AstroHUB is a web application for exploring observatories, sky cameras, public feeds and cached observing conditions.

## Requirements and setup

- Node **>=22.23.5 <23**, x64 (`.node-version` pins 22.23.5), with npm.
- PostgreSQL; the release verification procedure uses PostgreSQL 18.
- Astro + TypeScript frontend, a React/Leaflet map island, and a Node.js + TypeScript backend with Prisma.

Follow [development and verification](docs/DEVELOPMENT.md) for installation, environment configuration, database setup and local startup. Each service has its own package manifest, lockfile and `.env.example`. Install with `npm ci`; never commit real environment values.

## Features

The prerendered homepage includes a text catalogue and deferred map. Observatory and account pages render on the server. Password registration and login, PostgreSQL sessions and favourites are supported. Google sign-in is implemented and requires separate provider configuration. Weather and stream failures remain local to their widgets. Cards do not load livestream players; detail players disable autoplay.

The current [catalogue manifest](backend/src/catalogue-live.ts) contains 21 entries across 13 countries and 39 feed records (21 video and 18 external links). These are manifest counts, not a live database or stream-status check. PostgreSQL owns catalogue membership and feeds; [editorial JSON](frontend/src/content/observatories) supplies presentation text.

## Repository layout

| Directory | Contents |
| --- | --- |
| `backend/src` | API, authentication, caches, maintenance and catalogue imports |
| `backend/prisma` | Schema and ordered migrations |
| `backend/test` | Unit, HTTP and database integration tests |
| `frontend/src`, `frontend/public` | Routes, components, styles, assets and editorial content |
| `frontend/test`, `frontend/scripts` | Regression tests and validation tools |
| `deployment`, `scripts/deployment` | Windows launch and shutdown, loopback proxy and ngrok configuration |
| `scripts/release` | Reproducible isolated release qualification |
| `docs` | Setup, release verification, production and content-maintenance guides |

## Verification and operation

Use the [release verification guide](docs/RELEASE_VERIFICATION.md) for a fresh isolated qualification. It installs locked dependencies, builds both services and runs regression/browser tests using newly created disposable databases. Never run mutation tests against application data.

The [on-demand deployment guide](docs/ON_DEMAND_DEPLOYMENT.md) covers the Windows host, Caddy proxy, ngrok HTTPS tunnel, private configuration and start/stop commands. The demo is available while its host and tunnel are running. YouTube and Twitch embedded playback were confirmed on the public deployment. Twitch Helix status and previews are available with backend app credentials. Google sign-in requires a configured OAuth client and callback. See the [production startup contract](docs/PRODUCTION_STARTUP.md) for runtime and proxy requirements.

For content maintenance, see [editorial content](docs/EDITORIAL_CONTENT.md) and [preview attribution](docs/CATALOGUE_PREVIEWS.md). Source links and third-party attribution must be preserved; no blanket reuse licence is asserted.

Password recovery, Google unlink/replacement and device-management UI are not implemented. Provider and rate-limit coordination is process-local. Fixture tests do not certify live providers or all operating systems and browsers.
