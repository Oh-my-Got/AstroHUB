# V0.6 — Prerendered discovery verification

Implemented and verified 2026-10-07.

## Delivered

- `/` prerenders Hero, Explore location links and the complete public catalogue inside the shared shell. Hero artwork is local, decorative and scrolls with its section.
- `ObservatoryGrid` / `ObservatoryCard` accept data supplied by their owner. They contain no fetch, session lookup, provider integration or player. Missing previews and empty source lists retain the name and ordinary detail link.
- Backend catalogue reads aggregate enabled feed types, deduplicate them and omit feed/player payloads. Home and sitemap share one build read; the minimal public snapshot is safely serialized once in HTML for future enhancements.
- Missing/invalid coordinate pairs normalize to null without removing an observatory. Stable catalogue failure stops the build explicitly.
- No curated previews or provider cache exist yet, so persisted records expose `preview: null` and `enrichment: null`. Availability is Unknown, conditions have no cached data, and the non-interactive heart is visibly Not checked. No fabricated offline state, cloud percentage or freshness timestamp.
- `/observatories/` responds with HTTP 301 to `/#observatories`; detail/account links target the section directly. Sitemap excludes the legacy route.
- Home sections grow with content. Proximity snap belongs only to home main and is disabled for reduced motion and the approved short-height document-scroll fallback. Gallery has no separate scroll root.

## Checks passed

| Check | Evidence |
| --- | --- |
| Backend `npm run check`, `npm run build`, `npm run test:integration` | Types/build pass; 7 API tests pass against PostgreSQL, including deduplicated enabled source types and cleanup of temporary records |
| Frontend `npm run check` | 0 errors, 0 warnings, 0 hints |
| `npm run test:catalogue` | 3 tests: identity validation, public-field projection, script-safe JSON, duplicate rejection, invalid coordinates and empty collection |
| `npm run test:home-build` | Controlled build proves one shared backend request, initial detail links, safe JSON and explicit failure on unavailable stable catalogue; no optional/provider endpoints requested |
| `npm run build` + `node scripts/verify-seo.mjs` | Local noindex build passes; configured `SITE_URL=https://observatory.example` build and SEO verification also pass |
| `npm run test:home` | Chrome, JavaScript disabled: 1280×800, 375×812, 320×568, 800×800, 1024×400; anchors/history, native disclosure, both scroll-root modes, 40-card fixture with long/unbroken names, missing/broken previews, empty feeds/collection, 200% text and text spacing, reduced motion, image dimensions/loading, no runtime API/player requests, production redirect and excluded fixture |
| `npm run test:shell-production` | 20 no-JS page/viewport checks; detail/404/account, anchors/history and feeds remain usable |
| `npm run test:ssr` | Request-time detail, malformed/missing core, empty/invalid feeds, outage and bounded header/body timeout pass |
| `SHELL_ZOOM_PATH=/#observatories npm run test:page-zoom` | Actual Chrome 400% zoom from 1280 content pixels: innerWidth 320, DPR 4, root font 16px, no horizontal overflow, document-scroll fallback |
| Visual review | Wide Hero and narrow catalogue screenshots inspected; artifacts are ignored under `frontend/test-results/` |

Run the browser scripts with the bundled Playwright available through `NODE_PATH` (the same setup as V0.5). `test:home` expects dev on `127.0.0.1:4321` and production on `127.0.0.1:4322`; override with `HOME_TEST_URL` / `HOME_PRODUCTION_URL`. Start PostgreSQL and the rebuilt backend first, then build/start the frontend as described in `V0_4_RUNTIME.md`. Development fixtures return 404 in production.

Build freshness follows PostgreSQL catalogue contents at build time. Runtime detail retains its V0.4 request-time core contract. Map, provider cache/refresh, sessions and favourite mutations remain subsequent slices. V0.6 has no blockers; V0.7 has not been started.
