# V0.13 — Cross-cutting hardening

Status: local acceptance complete 2026-10-18. Historical findings below are retained; the final acceptance section supersedes earlier open items. Public deployment acceptance remains V0.15.

## Initial recent-auth findings (2026-10-14; policy superseded by ADR-030)

Found: ordinary Google login (including login while already authenticated) stamped the current time into the recent-auth field without provider evidence. This allowed the login route to bypass the stricter reauthentication route before setting a first password. Reauthentication also reset the ten-minute window at callback time instead of retaining the provider authentication time.

Fixed: every Google authorization requests auth_time. Only a safe integer timestamp within the ten-minute window, with at most five seconds of clock skew, supplies recent-auth evidence. The provider timestamp is retained, with tolerated future skew clamped to now. Missing/invalid/old evidence uses the existing non-recent epoch sentinel for a new session; an existing session retains its previous proof without extending it. Ordinary Google login and favorites remain available. Explicit reauthentication still requires the linked sub, bound user/session lineage and single-use flow; sensitive token rotation remains unchanged. Password confirmation remains the existing explicit reauthentication method for accounts with a password.

The Google-only first-password path stays closed without recent evidence. This is a safe interim state, not completion of the required equivalent reauthentication flow. User-facing errors now explain that account/favorites remain available instead of promising that retrying Google will fix missing claims.

Provider evidence: [Google Security bundle](https://developers.google.com/identity/siwg/security-bundle), checked 2026-10-14, distinguishes Google-session authentication from application sign-in, requires a published/verified app and enabled Session age claims, and states that Google Account reauth requests are unsupported. Account selection is not proof of credential re-entry. No unsupported max_age or prompt=login assumption was added.

## Verification

- Backend build passed; all 17 authentication tests passed, including missing/stale/future/non-finite/fractional evidence, login bypass attempts, same-sub enforcement, expiry of the original authentication window, token rotation, OAuth verification and concurrency.
- Frontend production build passed; Astro check: 69 files, zero errors/warnings/hints.
- Account browser suite passed: no-JS registration/login/reload/logout, first-password protection, password reauthentication, CSRF, private SSR, expiry, store failure, keyboard, enlarged text and viewport scenarios.
- The favorites browser suite initially exposed an obsolete fixture: it selected Paranal, now intentionally unlisted, from all database rows and then searched the public homepage for it. The fixture now selects listed records, matching the V0.12 discovery contract; retained unlisted favorites remain covered by catalogue tests.

- Favorites browser suite passed after the fixture correction: no-JS desired add, shared state, optimistic rollback/focus, concurrent removal, last-item empty state, mobile layouts, cross-tab revocation and isolated favorites-store failure.
- Nine catalogue/conditions/home-build/map-data tests passed. Production SSR initially found a stale wording assertion from before V0.11; it now checks unknown status on every known feed. The rerun passed all core failure cases (404 vs 503, malformed payloads, missing feeds, timeouts/slow bodies), no-index errors, runtime updates, no eager media and built-home survival during backend outage.
- `git diff --check` passed (existing line-ending notices only).

## Remaining acceptance

- Finish integrated failures, accessibility, responsive/zoom, performance and SEO checks with the final catalogue; record current evidence rather than copying old slice results.
- Google claims verification is superseded by the approved explicit confirmation policy (ADR-030). No Google Console publishing changes are required.
- Explicit same-sub Google confirmation replaces the previous claims dependency by user decision on 2026-10-18. Password verification is required at every link initiation. See ADR-030.
- Do not advance to V0.14 until the V0.13 exit gate is satisfied.


## Explicit confirmation implementation — 2026-10-18

ADR-030 implemented in auth-service/auth-google and the account UI. Google login no longer requests or uses auth_time for sensitive-action permission. Explicit reauth checks the existing sub and bound session, stamps the application confirmation time and rotates the token. Link initiation verifies the current password on every attempt; the callback preserves ownership checks and sensitive rotation. The account page asks for that password directly in Connect Google and provides Confirm with Google before the first-password form.

Verification: backend build and 18 auth tests passed, plus the subsequently added revoked/switched-confirmation test passed separately (19 total). Frontend production build passed after starting the local backend (the first attempt correctly failed on unavailable catalogue). Updated no-JS browser account suite passed, including a Google-only session without permission, hidden password form, explicit same-sub service confirmation without auth_time, visible password form and successful creation. This uses controlled verified-identity test data; a real Google interaction was not performed on this date. Existing callback tests validate signature, nonce, state and PKCE. Formatting check passed.

Authentication implementation requirements are complete under the approved policy. Remaining general V0.13 quality checks are still open; the active slice has not advanced.


## Final local acceptance — 2026-10-18

User reported that their general check worked without errors. This is recorded as user-reported manual evidence; no participant count, detailed scenario coverage or real Google callback trace is inferred from that report.

Additional checks against the final production build passed:
- SEO output: public home metadata, no private prerender, catalogue detail links, local noindex/robots and sitemap policy. Production-domain canonical behavior remains a deployment check.
- Production shell: 20 no-JS page/viewport combinations, one primary navigation/main/h1, touch targets, account anchors/history, HTTP error routes and excluded test fixtures.
- Actual Chrome 400% zoom on the homepage: 320 CSS-pixel content width, no horizontal overflow, visible document scrolling and 44-pixel navigation targets.
- Final catalogue: 12 API/static cards/map destinations and no-JS detail/source pages, retained Paranal, map hydration, 320/1280 layouts, isolated optional failures and no preactivation media.
- Streams browser suite: no player before activation; SDK failure/retry, source switching, stale callbacks, player failure/close and layouts; no-JS source access and one aggregate cache request. These are resource-loading/performance contract checks, not a numerical load-test or Core Web Vitals certification.

Combined with the earlier auth, favorites, SSR failure, keyboard/enlarged-text and build checks, no known local release-blocking gap remains under ADR-030. V0.13 is complete; V0.14 begins with real participant observations still pending. Deployment, public-domain/OAuth configuration and production smoke tests remain V0.15.
