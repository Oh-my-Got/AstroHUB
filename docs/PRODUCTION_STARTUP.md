# Production startup contract

This contract prepares the existing standalone Node services. It does not choose a
hosting platform or deploy them. Use Node >=22.23.5 <23. Recheck advisories before deployment.

## Configuration and build

- Install from both lockfiles with `npm ci`; backend Prisma generation must precede
  backend TypeScript checks. Frontend Astro checks generate their own types. Build the backend with `npm run build` in `backend`.
  Generation/build do not apply migrations. Provisioning a database and applying
  migrations require a separate deployment task and authorization.
- Supply the backend's `DATABASE_URL` through its environment or a private local `.env`.
  Never copy example placeholder credentials into a production database connection.
- Set backend `FRONTEND_ORIGIN` to the exact public HTTPS origin, without a trailing
  slash, credentials, path, query or fragment (for example `https://observatory.example`).
- Set frontend `SITE_URL` to that same HTTPS origin **at build time and runtime**.
  Astro embeds this site's allowed scheme/host/port into the build. Rebuild when it changes.
- Set frontend `BACKEND_URL` to its server-only backend origin. Production allows
  HTTPS, or HTTP on loopback only. A remote backend must have valid TLS; do not disable
  certificate verification. The retained example `PUBLIC_BACKEND_URL` is not consumed by current frontend source; never put credentials in any public variable.
- Start the configured backend before `npm run build` in `frontend`: stable catalogue
  reads are required for prerendering. Optional cache failure must not block stable content.
- OAuth and provider keys remain optional server-only settings. Configure Google redirect
  URLs to the public frontend origin plus `/auth/google/callback/` when enabling Google login.

## Start commands

Run each service from its package directory, or use these repository-root commands:

```powershell
npm --prefix backend start
npm --prefix frontend start
```

Both commands load `.env` only if present, allowing environment-injected deployment.
Both explicitly set `NODE_ENV=production` before importing the built server, even if an
inherited environment or `.env` specifies development. Do not bypass these commands by
running generated server entry files directly. Startup validation errors name the setting
without echoing its value. Backend startup rejects a missing/non-HTTPS/invalid frontend
origin; frontend startup rejects missing/invalid origins, HTTP public origins, and remote
plaintext backend connections. Both reject `NODE_TLS_REJECT_UNAUTHORIZED=0`.

Use `npm run dev` with the existing HTTP loopback examples for local development.
`npm start` is intentionally no longer a local-HTTP preview command.

## HTTPS boundary and diagnostic access

The Node services listen on HTTP behind a trusted TLS-terminating reverse proxy.
Bind them to loopback by default. If a hosting platform requires another bind address,
restrict direct access to those ports through its network controls.

The proxy must:

- serve a valid certificate for the exact configured public origin;
- redirect or reject HTTP before forwarding, including static files;
- overwrite client-supplied forwarding headers with the verified external scheme/host;
- forward the approved HTTPS host and scheme (`X-Forwarded-Host`, `X-Forwarded-Proto`),
  and preserve the browser's `Origin` header;
- enforce a suitable request limit (16 KiB for account/favourite forms) and bounded timeouts;
- keep backend and database ports private.

The frontend's production SSR middleware rejects non-HTTPS or non-site-origin requests
with 400. Astro's own host validation and cross-origin checks remain enabled. This middleware
does not serve as TLS termination and cannot protect static files served directly by the
adapter/proxy. Forwarded headers are trustworthy only behind the restricted proxy above.

Backend production authentication requires HTTPS `FRONTEND_ORIGIN`, generating host-only
`__Host-astro_session` / `__Host-astro_browser` cookies with `Secure`, `HttpOnly`,
`SameSite=Lax` and `Path=/`. Local HTTP development retains its existing non-Secure names.
Auth responses remain private/no-store. `/health` is a liveness check; production
`/health/database` returns 404. Liveness does not certify database readiness.

## Verification without the existing database

Use the isolated export procedure in the [verification guide](DEVELOPMENT.md). The current
[verification guide](DEVELOPMENT.md) lists prerequisites and a database-free allowlist. Do not copy `.env`. Run the allowlisted unit/build/browser
checks, then these commands from the corresponding package directories:

```powershell
# backend, after npm run build
node --test test/production.test.mjs

# frontend, sequentially (each build uses the same Astro cache)
node --test test/production.test.mjs
node --test test/request-body.test.mjs
node --test test/request-body-http.test.mjs
```

The backend production test replaces the database module in subprocesses using a test-only
Node loader hook. It never imports Prisma or connects to a database. The frontend test builds
against an in-memory backend, exercises local standalone and production entry modes, simulates
trusted proxy headers, and checks valid/rejected forms. These checks do **not** certify an
actual TLS proxy, certificate, remote database, live OAuth provider or deployed environment.
Those remain deployment acceptance checks; no deployment has been performed.


## Pending deployment acceptance

This application contract is implemented; hosting and deployment are still pending. Before a real
launch, select/review the hosting topology, verify TLS and proxy-header isolation, provision a
least-privilege database role, apply reviewed migrations, rehearse backup/restore and service
shutdown, and verify real OAuth redirects/provider behaviour. Recheck dependency/runtime advisories:
Prior advisory results are not a continuing guarantee.

The current authentication transport-peer rate limit and provider quota guards are process-local.
Do not claim multi-instance coordination without implementing and verifying it in an authorized
future deployment task. Session cleanup runs independently of provider timers, in bounded batches;
verify retention and backlog behavior with the isolated release tests. Health liveness
alone does not demonstrate database readiness, successful migrations or current catalogue contents.
