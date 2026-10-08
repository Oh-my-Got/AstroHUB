# Observatory Live — Architecture

The target architecture is specified by [Home](HOME_PAGE_ARCHITECTURE.md),
[Navigation](NAVIGATION_ARCHITECTURE.md), [Observatory detail](OBSERVATORY_DETAIL_ARCHITECTURE.md)
and [Account](ACCOUNT_ARCHITECTURE.md). ADR-021–024 reconcile these contracts.
These are implementation requirements, not evidence of completed implementation.

## 1. System overview

Validated high-level architecture:

```text
Astro + TypeScript frontend
            |
            | HTTP
            v
Node.js + TypeScript backend
       |              |
       |              +--> External APIs
       |                   - Open-Meteo
       |                   - YouTube Data API
       |                   - optional MPC
       |
       +--> PostgreSQL
```

The frontend and backend are separate architectural responsibilities even if they are deployed behind one domain/reverse proxy.

## 2. Responsibility boundaries

### Frontend

Responsible for:

- page/document structure;
- prerendered home and request-time detail/account HTML;
- responsive layout;
- navigation;
- interactive map;
- client-side widgets/islands;
- accessible UI states;
- local optimistic UI where appropriate.

Must not:

- hold protected external API keys;
- query PostgreSQL directly;
- depend on third-party API response schemas;
- turn one optional widget failure into a full-page failure.

### Backend

Responsible for:

- application HTTP API;
- session/authentication logic;
- authorization;
- database access;
- external API calls;
- validation/normalization;
- cache decisions;
- rate-limit/backoff logic;
- safe error responses.

### PostgreSQL

Source of truth for:

- users;
- observatories;
- feeds;
- favourites;
- optional sessions;
- optional normalized cached external data/status.

### External APIs

Provide enrichment only.

They do not define whether core catalogue entities exist.

## 3. Rendering strategy

| Route | Rendering and dependency | Failure contract |
| --- | --- | --- |
| `/` | Explicit prerender; backend/PostgreSQL public dataset at build | Core build failure is visible; optional cache failure still permits stable catalogue |
| `/observatories/[slug]` | Runtime SSR, `prerender = false`, no `getStaticPaths`; backend core per request | Missing/invalid slug 404; core unavailable 503; enrichment failure preserves 200 core |
| `/account` | Runtime SSR after server-side session validation | Store unavailable 503; invalid/expired cookie anonymous; favourites failure local |

A compatible SSR adapter is required; select it with the runtime/deployment decision.
Home remains static. No direct frontend PostgreSQL access. Do not wait for weather,
live status or session enrichment before sending detail core HTML. Metadata comes from
validated core. Personal/auth responses are private/no-store; account and error pages
are noindex. Sitemap includes published detail URLs without requiring prerendered detail files.

## 4. Home and shared shell

`SiteLayout` owns the local background, a single NavigationDeck and `main`.
Viewport-height CSS Grid reserves an auto-sized deck row; main is the sole native scroll
root. Wide/square places deck above main, portrait below. Use `100vh` then `100dvh`,
`min-block-size: 0`, safe areas counted once, accessible main name and skip link.
Short-height accessibility fallback restores document scrolling without a second scroll
root. Anchor offsets follow the active root. No approximate deck spacer or JS height logic.

Home main contains `#home`, `#explore`, `#observatories` in initial HTML. Hero art stays
inside Hero; background stays in the shell. Only home may use proximity snap; detail/account
do not inherit snap. Long sections remain reachable. Redirect the legacy catalogue URL
to `/#observatories` when migrating its links.

One embedded public build dataset drives text links, grid and map. Shared Grid/Card are
presentation-only: owners supply data/state/actions. Near gallery, one deduplicated cache
read patches changed enrichment fields; a separate aggregate personal read supplies
favourite IDs. Neither request scales per card. Account uses one owner-scoped JOIN and
at most one separate cache batch read, never provider requests.

## 5. Client islands

The map is a deferred React island near Explore, using the embedded dataset. Hero-only
initial load must not download its library or tiles. Textual fallback works without JS.
React is selected for this map, not for the whole site. Use small Astro/TypeScript
controllers for detail enrichment, user-activated players and account form enhancement.
Do not hydrate navigation for responsiveness or account for initial session detection.
Cards/grids never own fetch or polling. Personal state is never serialized into public build HTML.

## 6. Initial data model

### users

```text
id
email
password_hash      nullable for Google-only
google_sub         nullable, unique; not email-based identity
created_at
updated_at
```

### observatories

```text
id
slug
name
country
latitude
longitude
description
official_url
timezone?          optional until justified
created_at
updated_at
```

### feeds

```text
id
observatory_id     FK -> observatories.id
type
provider
source_url
external_id?       provider-specific id
enabled
created_at
updated_at
```

### favorites

```text
user_id            FK -> users.id
observatory_id     FK -> observatories.id
created_at

UNIQUE(user_id, observatory_id)
```

Required account supporting table: sessions (token_hash, user_id, created_at, expires_at, rotated_at, revoked_at and rotation-lineage support).

Potential cache tables:

- observatory_conditions;
- stream_status.

Exact schema is refined through migrations.

## 7. Feed abstraction

Internal feed types:

```text
VIDEO_STREAM
LIVE_IMAGE
ALL_SKY
EVENT_STREAM
OBSERVATORY_CAM
```

Frontend rendering should branch on the internal feed model, not provider-specific response shapes.

Provider adapters may normalize data into a shared model such as:

```ts
type StreamStatus =
  | { state: "live"; checkedAt: string; stale: boolean }
  | { state: "offline"; checkedAt: string; stale: boolean }
  | { state: "scheduled"; checkedAt: string; stale: boolean }
  | { state: "unknown"; checkedAt?: string; stale?: boolean };
```

Exact type names may change during implementation.

## 8. External API adapter pattern

Each external API should have a backend service/adapter.

Example:

```text
route/controller
      |
      v
conditions service
      |
      +--> cache
      |
      +--> Open-Meteo adapter
               |
               v
        validate external JSON
               |
               v
         normalize to app model
```

The frontend must never need to know third-party field names.

## 9. Validation

Validate:

- user input;
- route/query parameters;
- database mutation payloads;
- external API responses.

Planned option: Zod or an equivalent TypeScript schema validator.

The exact validation library is not yet validated.

## 10. API aggregation and failure isolation

Independent external calls must not create a single failure point.

Avoid semantics equivalent to:

```ts
await Promise.all([weather(), youtube(), other()]);
```

when one rejection would discard useful successful results.

Use independent error handling or an equivalent of `Promise.allSettled()` where partial success is useful.

Expected partial result:

```json
{
  "observatory": "...stable data...",
  "conditions": "...available...",
  "livestream": null
}
```

A failed stream-status lookup is not an HTTP 500 for the entire observatory page.

## 11. Cache strategy

Caching is primarily for:

- rate-limit protection;
- performance;
- resilience.

Detail enrichment / independent backend refresh pattern (not home/account cache-only reads):

```text
request
  |
  v
fresh cache? ---- yes ---> return
  |
  no
  v
external API
  |
  +--> success --> normalize --> update cache --> return
  |
  +--> failure --> stale cache exists?
                         |
                         +--> yes --> return stale + timestamp
                         |
                         +--> no --> unavailable
```

Home/account cache reads never trigger this refresh path, even on stale/missing entries.
Refresh runs independently of home/account visits through a bounded backend mechanism;
this does not authorize queues or separate worker infrastructure. Record the mechanism
before implementation. Each source has its own TTL and timestamps.

Candidate starting points only:

- weather: 15–30 minutes;
- live status: 10–30 minutes;
- static/enrichment metadata: days;
- preview refresh: around one hour where provider terms allow.

TTL values must be justified and adjusted based on provider rules.

## 12. Sessions and authentication

ACCOUNT_ARCHITECTURE.md defines the complete account contract. SSR `/account` renders
both `#account` and `#favorites` with the verified anonymous/authenticated state.
Password and Google sign-in coexist. Google identity uses unique verified `sub`; explicit
linking requires the current user and recent authentication, never automatic email merge.
Google-only users can set their first password conditionally, never replace an existing hash.

Use server-side sessions with hashed opaque tokens, finite month-scale expiry, atomic
rotation and revocation of the entire lineage. Production cookie: HttpOnly, Secure,
SameSite=Lax, Path=/, no broad Domain. Logout is POST with server revocation before
cookie clearing; late parallel responses cannot restore a revoked session. Store outage
is 503/fail closed, not anonymous. Exact library/store, TTL, rotation and recent-auth window
remain to be recorded before code.

HTML forms work without JS using POST/303; first-party mutations require CSRF/Origin
checks and ownership. OAuth/OIDC uses a verified library, PKCE, single-use state/nonce,
token validation and browser/intent binding. Personal/auth responses use private/no-store.
Allowlisted returnTo and pending desired favourite state survive password/Google flows;
capture fragments explicitly in the browser or supply a known safe target in HTML.
No password recovery, Google replacement/unlink, extra providers or device-management UI.

## 13. API route shape

Illustrative, not final:

```text
GET    /health
GET    /api/observatories
GET    /api/observatories/:slug
GET    /api/observatories/:slug/conditions
GET    /api/observatories/:slug/live

POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/session

GET    /api/favorites
POST   /api/favorites
DELETE /api/favorites/:observatoryId
```

Route names may change after implementation begins. Also provide aggregate cache/favourite
reads, Google initiation/callback/link and first-password actions. HTML POST removal must
work without JavaScript alongside any JSON API. These are action routes, not separate
login/register/favorites pages.

## 14. Error model

Distinguish at minimum:

- validation error;
- unauthenticated;
- unauthorized;
- not found;
- conflict;
- external service unavailable;
- internal error.

Do not expose:

- stack traces;
- secrets;
- database credentials;
- provider tokens;
- raw third-party failure payloads when unsafe/unnecessary.

## 15. Degradation hierarchy

From most stable to least stable:

```text
1. Local CSS/background/assets
2. Prerendered home HTML
3. Backend + PostgreSQL runtime detail/account core
4. External API enrichment
5. Third-party embedded media
```

A failure at layer 5 should not invalidate layers 1–4.

## 16. Map architecture

The map is an enhancement over core catalogue data.

Data origin:

```text
PostgreSQL observatories
        |
        v
one safely embedded build-time public dataset
        |
        v
map markers
```

Accessibility fallback:

- narrow layout: visible observatory list;
- wide layout: list available via dropdown/toggle.

If map initialization fails, the text list remains actionable.

Exact map library remains an open decision.

## 17. Navigation architecture

NAVIGATION_ARCHITECTURE.md owns the CSS contract: aspect ratio selects top/bottom
composition (square is top), named inline-size container queries select density.
One semantic DOM and logical focus order; no responsive JS or duplicate trees.
Wide primary links are geometrically centred; portrait actions have equal slots.
Density progresses through gaps, padding, brand icon, account icon, emergency text
reduction, then structural reflow. Preserve 44px targets and all destinations.
Measure thresholds with real content; exact density thresholds are still open.
Use the shared shell/scroll contract in section 4 and ADR-022.

## 18. Security boundaries

Backend-only secrets:

- database credentials;
- external API keys;
- session secrets.

Frontend receives only data necessary to render the UI.

Mutating cookie-authenticated requests require CSRF consideration.

Login requires rate-limit consideration.

Database access must use parameterized queries or a safe ORM/query builder.

## 19. Deployment assumptions

Not yet validated.

Desired property:

- frontend and backend should preferably be reachable under a coherent origin/domain structure to simplify cookies and avoid unnecessary CORS complexity.

Do not choose a deployment platform until the application requirements are concrete enough to compare hosting constraints.

## 20. Architecture decisions and remaining questions

- ORM/query layer: Prisma, selected in ADR-019;
- package manager: npm, selected in ADR-018;
- map library;
- session library/store;
- exact API cache storage schema;
- exact deployment target;
- whether MPC remains in final scope;
- React is selected for the deferred map; other islands require individual justification;
- SSR adapter/runtime and independent cache refresh mechanism;
- session TTL, rotation interval and recent-authentication window;
- measured navigation density thresholds and short-height fallback.
