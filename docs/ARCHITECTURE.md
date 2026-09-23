# Observatory Live — Architecture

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
- prerendered public presentation;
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

Public stable observatory content should be prerendered/server-rendered through Astro where practical.

Dynamic/personalized content should be isolated:

- current conditions;
- live status;
- favourite button/state;
- interactive map.

Conceptually:

```text
Observatory page
├── stable observatory information   prerendered/server-rendered
├── known feed definitions           prerendered/server-rendered
├── conditions                       dynamic island
├── live status                      dynamic island
└── favourite                        dynamic island
```

This improves:

- SEO;
- initial rendering;
- resilience when backend/external services are temporarily unavailable;
- separation of failure domains.

## 4. Home page architecture

The home page is a normal vertical document.

```text
/
├── HeroSection
├── MapSection
└── ObservatoryGrid
```

Persistent shell:

```text
SiteLayout
├── Background
├── ResponsiveNavigation
└── page content
```

Hero-only planet assets belong inside `HeroSection`, not inside the persistent background layer.

## 5. Client islands

Use client-side hydration only where interaction requires it.

Candidate islands:

- map;
- map/list selector if needed;
- weather/conditions;
- stream/live status;
- favourite button;
- session-aware small navigation state if necessary.

Do not automatically introduce React or another framework for every interactive element.

Use a framework island only if plain Astro/client TypeScript becomes unnecessarily complex.

## 6. Initial data model

### users

```text
id
email
password_hash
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

Potential later tables:

- sessions;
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

General pattern:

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

Each data source may have a different TTL.

Candidate starting points only:

- weather: 15–30 minutes;
- live status: 10–30 minutes;
- static/enrichment metadata: days;
- preview refresh: around one hour where provider terms allow.

TTL values must be justified and adjusted based on provider rules.

## 12. Sessions and authentication

Preferred semantics:

```text
login
  |
  v
backend validates credentials
  |
  v
server-side session created
  |
  v
HttpOnly cookie contains session identifier
```

Cookie requirements in production:

- `HttpOnly`
- `Secure`
- appropriate `SameSite`
- explicit expiration policy

Session state should survive ordinary backend restarts if practical.

Exact session library/store is still an open decision.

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

Route names may change after implementation begins.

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
2. Prerendered public HTML
3. Backend + PostgreSQL runtime features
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
backend/API or build-time public data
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

One logical navigation component.

Presentation depends on available width:

```text
wide   -> fixed top
narrow -> fixed bottom
```

Do not use user-agent device detection.

The final breakpoint is selected based on layout behaviour after implementation.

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
- whether any complex island needs React/Svelte.
