# Reproducible release verification

Run the committed Windows qualification procedure from a clean committed revision:

```powershell
./scripts/release/verify.ps1 -NodeDirectory <directory-containing-Node-22.23.5> -PostgresBin <PostgreSQL-18-bin-directory>
```

Prerequisites: Git, PowerShell with `Expand-Archive`, Node **22.23.5** with npm, PostgreSQL 18 tools (`initdb`, `pg_ctl`, `createdb`, `pg_dump`, `pg_restore`), installed Google Chrome for legacy browser suites, and network access to npm and the Playwright browser download service. The runner installs pinned dependencies with `npm ci` and provisions Chromium from the declared Playwright version. On Windows, execute with permission to launch child browser/database processes. No existing PostgreSQL service or application `.env` is required.

The runner refuses occupied ports 55440, 55441, 3001, 4321 and 4322 and an existing evidence directory. It archives committed `HEAD` into a fresh ignored `test-results/release-<timestamp>/source`; uncommitted changes are deliberately excluded. It initializes its own loopback-only, trust-authenticated disposable clusters, creates all guarded test databases, replays migrations, seeds twice, compares Prisma schema, and verifies a backup restoration. These disposable credentials must never be used for deployment. It stops only clusters it started and retains evidence; it does not delete previous runs or connect to the application database.

Backend and frontend checks run serially, followed by local SSR/browser integration, a secure-configuration build/startup, current-catalogue acceptance, actual Chrome page zoom, SEO, and fresh npm advisory queries. The runner stops at a failing stage; a partial run is not qualification. Individual command logs and the integrated JSON ledger are retained with the tested revision. Browser fixtures disable provider refresh, use synthetic OAuth availability without exchanging real credentials, and explicitly supply stream states where needed. External-service observations are not inferred from these results. Secure startup uses simulated trusted proxy headers; real hosting/TLS acceptance remains pending.

## Release inventory

`scripts/release/verify.ps1` explicitly lists the 16 backend and 17 frontend Node test files. The integrated stage adds `ssr` and `database-ssr` (19 frontend files total), plus all 11 standalone browser scripts: account, favourites, streams, shell, shell-production, home, map, conditions-browser, shared-cards, design-home and design-pages. The cross-tab browser test runs in five independent processes, stopping on the first failure, without retries. Its repeats are stability evidence, not additional distinct tests. The original failing suites remain in the release set. Test-case totals come from fresh TAP output; browser scripts and viewport scenarios are reported separately, not added to unit-test totals.

## Explicit exclusions

| Script/check | Classification and replacement |
| --- | --- |
| Removed historical recurring-browser script | Historical V0.12 fixture exercise with 24 cards and fixed IDs 98/99; not a current release command. Current recurring provider/player tests and aggregate stream browser tests remain mandatory. |
| Removed historical verify-catalogue script | Historical 12-entry catalogue acceptance with retained Paranal and old source markup. Current API/manifest assertions plus `scripts/release/public-acceptance.mjs` verify the 21-entry catalogue, every detail route, no-JS navigation and responsive layout. |
| `frontend/test/catalogue-expansion-live.mjs`, `streams-live.test.mjs`, optional Twitch live mode | Live provider acceptance; excluded from deterministic qualification. Credentials, network availability and provider-specific acceptance must be handled separately before deployment. |
| `frontend/scripts/measure-*.mjs` | Exploratory measurements, not release pass/fail tests. No performance claim is derived from exclusion. |

Historical 12-entry catalogue and fixed-ID recurring-browser scripts are excluded from this release; their current replacements above remain mandatory. The final verdict must also account for publication/privacy decisions, real OAuth callback registration, hosting/proxy configuration and operational backup/rollback procedures.
