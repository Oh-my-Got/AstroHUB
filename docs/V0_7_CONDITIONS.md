# V0.7 — Observing conditions and cache verification

Implemented and verified 2026-10-07. Refresh mechanism approved by the user; see ADR-025 in `DECISIONS.md`.

## Delivered

- Backend Open-Meteo adapter requests current temperature (°C), humidity (%), total cloud cover (%) and wind speed (km/h). It validates UTC model time, units and ranges, preserves missing values as null, bounds the entire upstream request to 5 seconds and exposes normalized public fields only.
- PostgreSQL `conditions_cache` stores successful weather, coordinates, fetched/expiry timestamps and failure cooldown. Migration `20261007140000_conditions_cache` applied successfully. Successful retrieval is fresh for 15 minutes; expired data is visibly stale. Failures keep original successful timestamps and apply 5/10/20/30-minute backoff. Changed coordinates invalidate old data and serialize behind an active old-location request.
- Detail and the independent timer share per-observatory single-flight. Timer starts with the existing backend and runs non-overlapping, sequential batches of at most 20 every 15 minutes, with a rotating ID cursor. Shutdown waits for the active batch before disconnecting PostgreSQL. No worker service, queue or added dependency.
- `GET /api/observatories/:slug/conditions` can refresh stale/missing data. `GET /api/conditions/cache` reads all public cached states in a bounded aggregate database read and never invokes providers. Both are read-only; malformed/unknown detail slugs retain 400/404 and DB failures remain safe 503.
- Same-origin Astro proxy endpoints expose normalized conditions with `Cache-Control: no-store`. Core detail HTML does not await conditions. The client widget supports loading, success, stale, unavailable/unknown and explicit update; no-JS retains core, feeds and an honest enhancement message.
- Home build adds one optional cache read to its shared core dataset. Cache outage/malformed entries do not fail stable catalogue publication. Snapshot values are labelled last known, with model/retrieval/expiry timestamps; stale remains stale and no model time is fabricated from the client clock.
- Near gallery, simultaneous consumers share one aggregate cache-only read. Repeated intersection events do not refetch; an explicit retry is controlled and deduplicated. The controller patches changed condition fields only, retaining card DOM, order, focus and unrelated personal state. Missing/malformed rows and unknown IDs cannot erase or add cards; failed cache reads retain useful snapshots.
- Open-Meteo attribution and a CC BY 4.0 link accompany actual model data. Live availability remains unknown; no live-feed provider integration, map or authentication work was added.

## Checks passed

| Check | Result |
| --- | --- |
| Backend `npm run check`, `npm run build` | Passed |
| Backend `npm run db:migrate` | New migration applied; no pending migration |
| Backend `npm run test:conditions` | 9 tests: adapter/time/unit validation, missing values, fresh/expired/stale/missing/malformed lifecycle, persistent cooldown, 25 simultaneous callers/one provider request, fair 20-record batches with no overlap, coordinate edits in flight and public-field projection |
| Backend `npm run test:integration` | 8 PostgreSQL/API tests; cache-only fresh/expired/missing/malformed states, enabled source metadata, persistence, safe failures and temporary-record cleanup |
| Frontend `npm run check` | 0 errors, 0 warnings, 0 hints |
| Frontend `npm run test:conditions` | 3 tests: normalized public schema, expiration using backend expiry and shared-reader deduplication/explicit retry |
| Frontend `npm run test:catalogue` | 3 existing public snapshot/security/coordinate tests pass |
| Frontend `npm run test:home-build` | Controlled builds prove one core + one cache read, cached model values/timestamps in initial HTML, optional cache outage survival, safe serialization and explicit core-build failure |
| Frontend build + SEO | Local noindex and configured `SITE_URL=https://observatory.example` builds pass; final output rebuilt without the test origin |
| Frontend `npm run test:conditions-browser` | Chrome production: Hero avoids cache requests; gallery makes one aggregate request; retry/partial/malformed rows preserve card identity, focus, personal DOM and collection size; detail success/stale/unavailable/error retain feeds and valid timestamps; no-JS core remains usable. Repeated against final bundle |
| Frontend `npm run test:home` | 5 no-JS viewports; both scroll roots, long names, missing/broken media, empty feeds/collection, text zoom/spacing, reduced motion, anchors/history and production redirect |
| Frontend `npm run test:shell-production` | 20 no-JS page/viewport regressions pass |
| Frontend `npm run test:ssr` | Core detail remains independent of deliberately blocked optional endpoints; core errors, empty/invalid feeds and bounded header/body timeouts pass |
| Real provider smoke | Independent backend refresh populated both seeded observatories from Open-Meteo; real same-origin cache/detail proxy → backend → PostgreSQL paths returned normalized data and preserved timestamps |
| Visual review / diff | Gallery and narrow detail screenshots inspected under ignored `frontend/test-results/`; `git diff --check` passes |

## Running and limits

Use the startup sequence in `V0_4_RUNTIME.md`, applying `npm run db:migrate` and rebuilding the backend before starting it. The timer runs by default; `CONDITIONS_REFRESH=disabled` disables only the independent timer for local diagnostics. `NODE_ENV=test` disables that timer automatically so integration tests never depend on startup provider traffic. Detail requests can still use the service.

Browser scripts use the same bundled Playwright setup through `NODE_PATH` as V0.5/V0.6. `test:conditions-browser` expects production at `127.0.0.1:4322` (override `CONDITIONS_TEST_URL`). `test:home` also expects dev at `127.0.0.1:4321`.

This accepted refresh design assumes one backend instance. Multiple instances require coordination before enabling multiple timers. Batches deliberately limit refresh throughput for a larger catalogue; stale values stay labelled until their next successful refresh. There is no client polling. No V0.7 blocker remains; V0.8 has not started.

Provider policy references checked 2026-10-07: [current weather documentation](https://open-meteo.com/en/docs), [non-commercial/educational use and attribution terms](https://open-meteo.com/en/terms).
