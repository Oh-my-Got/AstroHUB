# V0.10 — Favorites

Implemented and verified locally on 2026-10-13.

## Delivered

- Additive `favorites` migration with composite owner/observatory key, foreign keys and cascading cleanup. Applied to the local PostgreSQL database.
- Authenticated owner-scoped aggregate read: one SQL join supplies all stable card fields and known feed types. No provider requests, per-card lookups or cache refresh. Optional conditions are deliberately absent on account cards when not supplied.
- Explicit idempotent add/remove operations, session-lineage locking alongside revocation, CSRF/Origin validation, bounded forms and private/no-store responses. Client-supplied user IDs cannot select the owner.
- Runtime SSR favorites using shared ObservatoryGrid/Card, accurate empty state, independent list-error state and ordinary POST/303 removal. Signed-in visitors following a no-JS save link can explicitly save on the account page.
- Page-owned progressive enhancement on home, detail and account; shared accessible heart controls, per-ID pending guard, optimistic state, exact-order rollback, focus recovery and announcements. A 401 discards private cards and returns to fresh account SSR. Page-generation checks discard late responses; persisted pageshow reloads state.
- Authenticated completion consumes the pending desired-add exactly once after password/Google success. Duplicate intent never toggles an existing favorite off. A missing observatory clears the intent and reports it; a store failure retains it for explicit retry without failing an already completed login.
- Allowed local return routes retain query and fragment. Browser actions explicitly capture those values; no-JS links supply their known destination. External and ambiguous routes are rejected.

## Evidence

- Backend build passes; frontend production build passes with backend available for the public build snapshot.
- `npm run test:favorites` in backend passes: ownership, eight concurrent duplicate adds, independent users, repeated removal, deterministic list, pending consumption/replay, invalid and missing IDs, HTTP CSRF/Origin rejection, revoked/anonymous sessions and FK cascade.
- All 16 existing backend authentication tests pass, including safe return targets, OIDC verification, rotation and identity races.
- `npm run test:favorites` in frontend passes using disposable local test accounts: no-JS save intent through registration and return, add/remove, actual empty state, shared home/detail state, 503/403/network-error rollback, keyboard focus restoration, parallel final removals, cross-tab logout and preserved query/hash.
- A separate mock backend confirms favorites-only SSR failure preserves the verified account and never displays a false empty list. This is a controlled failure test, not a live provider test.
- Browser widths 1280, 375 and 320 have no horizontal document overflow; desktop/mobile screenshots inspected in `frontend/test-results/favorites-*.png`.
- Existing account browser suite passes: no-JS login/register/logout, reload, password methods, CSRF, expiry, responsive/text-size checks and session-store failure.
- Production shell regression passes all 20 no-JS page/viewport checks, anchor/history navigation and error routes.

The test suites clean up only their disposable records. Real account credentials and identity methods were not changed. V0.9 deferred security hardening remains deferred; V0.11 live-provider work is not part of this slice. Timeout uses the same rollback path as network failure; native browser bfcache admission and real Google login were not repeated in this slice.
