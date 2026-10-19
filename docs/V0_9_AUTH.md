# V0.9 — Account/authentication implementation and checks

Implemented and checked locally on 2026-10-08. **Active slice remains V0.9**: real Google login/callback, reload and logout pass; Google recent-authentication acceptance remains blocked; do not claim its Exit yet.

## Implemented

- Additive Prisma/PostgreSQL migration for users, revocable session lineages, hashed tokens and one-use OAuth flows. DB constraints prevent duplicate identities and users without a login method.
- User-approved session policy: 90-day absolute lifetime, 7-day periodic rotation, 10-minute recent authentication. Atomic lineage locks, short predecessor grace, immediate sensitive rotation and whole-lineage logout.
- Argon2id registration/login, neutral credential errors, explicit password reauthentication, conditional first-password installation, server-side identity checks.
- Google OIDC integration with PKCE, state/browser/intent binding, nonce and signature/issuer/audience/expiry checks. Explicit Google linking and same-sub reauthentication; no email-based merge or replacement of a linked subject. Consumed flows erase verifier/nonce; expired flows are removed on a subsequent initiation.
- Runtime account SSR and ordinary POST/303 forms, one account/favorites section each, private/no-store, noindex, clear dependency failures, account navigation state and persisted-pageshow reload.
- Validated return allowlist, canonical trailing-slash routes, explicit favorites context in navigation. Pending desired-add ID retained in session for V0.10. No favorites persistence/mutations/list query in this slice.
- CSRF/browser cookie plus exact Origin, bounded form body at backend, bounded process-local auth attempt cap. Production requires HTTPS and host-only Secure cookies.

## Verified

- Local additive migration applied; backend build and frontend production build pass.
- Astro/TypeScript: 53 files, zero errors/warnings/hints.
- Backend `npm run test:auth`: 16 tests pass (rerun 2026-10-12). The HTTP cancellation test also verifies one-use consumption, verifier/nonce erasure and rejection of callback replay without a session cookie. Includes identity/password behavior; unknown and Google-only login errors; pending context; absolute expiry; 12 concurrent rotation reads with exactly one successor; logout rejecting a late successor; removed/expired sessions; first-password race; browser-bound/expired/replayed Google state; known sub with changed email; new Google-only identity; conflicts; session revoked during link; recent same-sub reauthentication; concurrent Google creation and conflicting links.
- The OIDC test uses real test RSA signatures and a local transport stub, exercising the actual openid-client callback verifier, including rejected signature, issuer, audience, expiry, nonce/state and transmitted PKCE verifier. It is not a live Google test.
- Frontend `npm run test:account` passes with self-started backend/production SSR. No-JS favorites navigation, registration/login/reload/logout, password reauthentication and first password; empty password after failure; Origin/CSRF rejection; cross-tab logout; no token in HTML; HTTP 503 and no false logout cookie on store failure.
- Browser layouts checked at 1280x800, 375x812, 320x568 and 800x800, plus enlarged text/spacing and keyboard skip link. Anonymous/authenticated screenshots inspected. JavaScript-enabled reduced-motion context exercises the persisted-pageshow reload handler with a synthetic event; this is not proof of native bfcache admission.
- Production shell regression: 20 no-JS page/viewport checks, HTTP errors, feed links, account anchors/history, excluded fixtures.
- SEO check passes: home is built, account is not prerendered; shell test confirms runtime account noindex.
- Backend dependency installation audit: zero vulnerabilities. `git diff --check` passes.

Browser tests use the installed Playwright runtime through NODE_PATH. Test-created users are removed; no real accounts or credentials are needed.

## Remaining external acceptance

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` only in the ignored local `backend/.env`; restart backend. Configure a Google OAuth Web application with an authorized redirect URI exactly equal to `FRONTEND_ORIGIN + /auth/google/callback/` (for the existing local origin: `http://127.0.0.1:4321/auth/google/callback/`). Do not paste secrets into chat or commit them.

Then verify real Google login/new-user, cancellation, explicit link, conflicts and reauthentication. Google reauthentication requests `auth_time`; an absent or old value fails closed, requiring a new Google sign-in. Confirm provider/console support for this claim in the real client. See [Google OIDC parameters](https://developers.google.com/identity/openid-connect/reference).

Deployment target remains undecided. The current transport-peer rate limit is an aggregate cap behind the Astro proxy; shared rate limiting and trusted proxy configuration need review before multi-instance deployment. V0.10 owns favorites and consuming pending add intent.


## Live verification progress — 2026-10-12

The local configuration contains both Google OAuth values; no values are recorded here. Backend runs on 3001 and production Astro on 4321. Real Google authorization and code exchange succeeded: the account page shows Google linked and no password. Reload preserved the session, logout returned to guest, and a subsequent Google login succeeded with the favorites return context. The real account is retained. Secrets remain in the ignored local environment file.

For the recent-authentication check, only the latest active local application session was aged beyond the ten-minute window. Confirm with Google returned `reauth_failed`; the account remains signed in, but method changes stay blocked. This establishes that Google did not supply acceptable fresh authentication evidence; the current response does not distinguish an absent claim from an old claim. No tokens or claims were logged. The session timestamp was not restored to bypass this check.

Google's [Security bundle documentation](https://developers.google.com/identity/siwg/security-bundle) states that session-age claims require a published, verified application and Settings > Advanced Settings > Session age claims. It also states that Google does not support Google Account reauthentication requests. Those provider prerequisites have not been verified for this OAuth client. Merely selecting an existing Google account cannot guarantee a fresh Google authentication timestamp.

V0.9 remains active: resolve provider support and verify fresh same-sub reauthentication, or obtain an explicit architectural decision for a different step-up method. Do not silently substitute token issuance time or account selection for the approved fresh-authentication requirement. Real linking/conflict acceptance is still pending; controlled tests cover those cases. HTTP cancellation/replay is now covered by the additional test, not claimed as live Google cancellation.
