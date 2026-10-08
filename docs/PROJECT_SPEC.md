# Observatory Live — Project Specification

The target architecture is specified by [Home](HOME_PAGE_ARCHITECTURE.md),
[Navigation](NAVIGATION_ARCHITECTURE.md), [Observatory detail](OBSERVATORY_DETAIL_ARCHITECTURE.md)
and [Account](ACCOUNT_ARCHITECTURE.md). ADR-021–024 reconcile these contracts.
These are implementation requirements, not evidence of completed implementation.

## 1. Product summary

**Observatory Live** is a public web portal for exploring astronomical observatories and public observation feeds.

The site combines:

- a curated PostgreSQL catalogue of observatories;
- public feeds linked to those observatories;
- current observing conditions from an external API;
- live/status metadata from feed providers where available;
- user accounts and favourites.

The core catalogue must remain useful when third-party APIs fail.

## 2. Primary user goals

A visitor should be able to:

1. discover observatories visually or through a text catalogue;
2. open an observatory detail page;
3. understand where the observatory is and what public feeds it provides;
4. check current observing conditions when available;
5. determine whether a supported public stream is currently live when that status is available;
6. follow the feed or official source;
7. register/log in and save observatories to favourites.

## 3. Main information architecture

### Public

- `/` — prerendered document with `#home`, `#explore`, `#observatories`.
- `/observatories/[slug]` — runtime SSR detail, without `getStaticPaths`.
- The catalogue destination is `/#observatories`; a separate `/observatories` page is not required.
  Migrate existing links and redirect the legacy catalogue URL to the home anchor.

### Session/user

- `/account` — SSR anonymous/authenticated page, with `#account` and `#favorites` present in both states.
- Login/register, Google sign-in/linking and account actions live in `#account`.
- Favourites live at `/account#favorites`; separate login/register/favorites/profile pages are not planned.
- Action/API endpoints remain separate from page routes. Preserve safe returnTo and pending favourite intent through authentication, including the originating hash.

## 4. Home page

The home page is one semantic document with native vertical scrolling in the shared shell’s `main`, not a scroll-hijacked slideshow and not primarily an SPA.

### 4.1 Hero

Visual composition:

- persistent star-field/space background;
- separate hero-only transparent planet artwork;
- headline similar in meaning to:
  - "Let’s go investigate the universe from home";
- down-arrow anchor link to the map section.

The planet artwork is not part of the persistent page background. It scrolls/fades away with the hero.

### 4.2 Map section

Wide layout:

- large interactive world map;
- observatory/feed markers;
- the map occupies most of the section;
- a textual observatory list remains available through a dropdown/list toggle.

Narrow layout:

- map remains available;
- a visible textual list of available observatories appears below/around it;
- the list is a first-class interaction method, not an afterthought.

The map must never be the only way to choose an observatory.

The map is a React island loaded near Explore. Initial Hero-only loading must not load
map code/library/tiles. Reuse one safely embedded public build dataset for map and grid;
do not refetch coordinates. Text links exist in initial HTML and work without JS.

### 4.3 Observatory grid

A responsive grid of observatory cards.

A card may include:

- preview image/thumbnail/placeholder;
- observatory name;
- location;
- supported feed type;
- live/status badge if known;
- link to detail page.

Use shared presentation-only `ObservatoryGrid`/`ObservatoryCard` on home and account.
Neither component fetches data. Near the gallery, one deduplicated aggregate backend
cache read refreshes changed enrichment fields only; no provider calls on cache miss/stale.
Session/favourite IDs are read in aggregate, separately from public build data.
Refresh errors preserve the snapshot, focus and personal state. Cards never load players.
Anonymous favourite actions preserve an allowlisted internal returnTo (including hash)
and idempotent pending add intent through login/register/Google; mutations support rollback.

## 5. Observatory detail page

Stable/core content:

- observatory name;
- slug/public URL;
- country/location;
- coordinates;
- description;
- official site;
- known feeds;
- stable preview/media where permitted.

Dynamic/enrichment content:

- current observing conditions;
- live stream status;
- user favourite state;
- optional provider metadata.

Dynamic failure must not remove stable/core content or delay core HTML.
Core data is loaded at request time through the backend with bounded timeout: missing or
invalid slug returns 404; unavailable/invalid core data returns 503; enrichment failure
leaves a 200 core page. Metadata is generated from core data in the initial SSR HTML.
No player, iframe, SDK, media request or provider preconnect loads before explicit user
activation. Scroll, hover, idle and hydration are not activation. Keep source links available.

## 6. Feed model

A feed is more general than a YouTube stream.

Initial feed types:

- `VIDEO_STREAM`
- `LIVE_IMAGE`
- `ALL_SKY`
- `EVENT_STREAM`
- `OBSERVATORY_CAM`

Potential providers include:

- YouTube;
- official observatory image/webcam endpoints;
- official embedded feeds;
- other public providers whose terms allow the chosen usage.

A feed record should represent provider/type/source metadata without forcing every feed into one media format.

## 7. Data ownership

### PostgreSQL owns

- observatories;
- feed definitions;
- users;
- favourites;
- session state if selected implementation stores it in PostgreSQL;
- optional normalized cache/status data.

### External services provide enrichment

Planned/considered:

- **Open-Meteo** — observing/weather conditions;
- **YouTube Data API** — supported livestream status/metadata;
- **Minor Planet Center** — optional observatory enrichment.

The frontend must not treat third-party APIs as the source of truth for whether an observatory exists.

## 8. Database minimum

The coursework requires at least three database tables.

Current natural schema already exceeds the minimum:

- `users`
- `observatories`
- `feeds`
- `favorites`

Likely supporting tables may include:

- sessions;
- stream status cache;
- observatory conditions cache.

Do not create artificial tables only to satisfy the minimum.

## 9. Session/user scope

The account system remains deliberately small.

Required:

- SSR `/account` with password login/register, Google login and explicit Google linking;
- password-only, Google-only or combined identities, keyed internally by `users.id`;
- unique Google `sub`; never auto-link or merge by email;
- Google-only users may set their first password after recent authentication; do not overwrite an existing password;
- server-side sessions with hashed opaque tokens, finite month-scale lifetime, atomic rotation and revocation of the entire rotation lineage;
- POST logout, CSRF-protected forms and authenticated favourites, all usable without JS on account;
- private/no-store account and auth responses; session-store failure is 503, not anonymous;
- aggregate owner-scoped favourites query, shared cards, idempotent removal and optimistic rollback as enhancement.

Exact session TTL, rotation interval, recent-authentication window and library/store are
implementation decisions to record before coding; no numerical values are implied here.
Google flow uses a verified OAuth/OIDC library, PKCE, one-time state and nonce, token
validation and explicit login/link intent as detailed in ACCOUNT_ARCHITECTURE.md.

Out of scope: additional social providers, avatars, nickname, email verification,
password reset/recovery, changing an existing password, unlink/replacement of Google,
account merge, device-management UI, complex profiles and notifications.

## 10. Responsive behaviour

Use one DOM and logical focus order. Navigation placement depends only on viewport aspect
ratio: width >= height (including square) places the deck above main; portrait places it below.
Density is independent and uses named inline-size container queries. No runtime JS,
ResizeObserver, matchMedia or viewport-width density breakpoints.

Content grids and map/text composition depend on available content space. A wide detail
grid requires enough space, not landscape alone. Measure container thresholds with real
fonts, locales and account states; no final numeric thresholds are chosen in this document.

## 11. Navigation

One semantic NavigationDeck DOM, in order: brand/home, primary links, account.
Destinations: `/#home`, `/#explore`, `/#observatories`, `/account#favorites`, `/account`.
Home is the brand link; do not duplicate it as a second action unnecessarily.

- Wide: geometrically centred primary group, symmetric side tracks.
- Portrait: equal slots for brand, every primary link and account.
- Density sequence: full → smaller gaps → smaller padding → brand icon → account icon → emergency text reduction.
- Keep 44 × 44 CSS px targets, accessible icon names and all primary links.
- Use content reflow after density states are exhausted; no JS adaptation or duplicate navigation.
- Deck occupies an auto-sized shell row and stays outside the scrolling main; no fixed-height spacer.
- Safe areas, keyboard, text zoom and short viewport fallback follow NAVIGATION_ARCHITECTURE.md.

## 12. Layout sizing

Prefer fluid layout primitives:

- `%`
- `fr`
- `rem`
- `min()`
- `max()`
- `clamp()`
- `minmax()`
- `aspect-ratio`
- flex/grid

Avoid arbitrary fixed pixel positioning for primary layout.

Fixed dimensions are acceptable when they express a real UI constraint, for example:

- minimum touch target;
- border width;
- icon size;
- practical min/max component size.

Fullscreen-style sections should use a minimum height rather than a hard fixed height when content may grow.

## 13. Scrolling and motion

- Shared shell: viewport-height CSS Grid (`100vh` fallback, then `100dvh`), auto deck row and `minmax(0, 1fr)` main row.
- `main` is the sole native scroll root with `min-block-size: 0`, accessible name, keyboard scrolling and skip link.
- Auto-sized rows reserve the actual deck height; safe areas are counted once. No nested gallery scrollbar or JS height measurement.
- If deck leaves too little usable height, a tested CSS height fallback restores common document scrolling and preserves placement/order. Only one scroll root is active.
- Real anchors work on direct entry, history/back and no-JS navigation. Apply scroll padding/margins to the active root without double-counting deck height.
- Home may use proximity snap; detail and account have no inherited snap. Sections grow with content.
- Never intercept wheel/touch/keyboard scrolling. Reduced motion disables optional animations and smooth/snap motion as needed.

## 14. Background and hero assets

The persistent space background must be highly reliable:

- local optimized asset and/or CSS gradient/texture;
- no dependency on an external API;
- no runtime JavaScript requirement.

Hero planets:

- separate transparent visual assets;
- only belong to the hero;
- disappear/scroll away with the hero;
- optimize file size;
- consider modern formats where appropriate.

## 15. Media and previews

Catalogue/grid:

- thumbnail/static preview only;
- no automatic loading of many video players.

Detail page:

- real player/embed and all associated resources load only after explicit user activation.

Possible preview caching/update target:

- approximately hourly for suitable providers.

Before caching/hotlinking third-party media:

- check provider terms;
- record attribution/licensing requirements;
- cache only where permitted.

## 16. Accessibility

Minimum expected practices:

- semantic HTML;
- logical heading structure;
- keyboard navigation;
- visible focus;
- native links/buttons where possible;
- form labels;
- meaningful image alt text;
- decorative images hidden from assistive technology;
- adequate contrast;
- status is not communicated by colour alone;
- accessible name/title for embedded media;
- map has a textual alternative;
- no primary action available only on hover;
- reduced-motion support.

The site must remain navigable without requiring precise pointer interaction with the map.

## 17. SEO

Public pages should be SEO-friendly.

For observatory pages:

- meaningful rendered HTML;
- unique page title;
- meta description;
- semantic heading hierarchy;
- canonical URL where appropriate;
- crawlable internal links;
- sitemap;
- robots policy;
- useful stable content available without requiring client-side API hydration.

`/account` is private/no-store and noindex, excluded from sitemap. Detail 404/503 responses are noindex. Sitemap can list runtime detail routes from the public catalogue without prerendering them.

## 18. External API UX

Every dynamic API-backed widget must define at least:

- loading;
- success;
- stale;
- unavailable/error.

Important semantic rule:

**unknown is not the same as negative**.

Examples:

- YouTube API failure must not become `OFFLINE`.
- Missing weather data must not become `0% cloud cover`.

When showing stale cached data, display the last update/check time.

## 19. Graceful degradation

The desired degradation hierarchy is:

1. local CSS/background assets;
2. prerendered home HTML;
3. backend + PostgreSQL for runtime detail/account core;
4. external API enrichment;
5. third-party media playback.

External enrichment failure preserves core content. Runtime core failure returns 503 on detail/account; only already-built home content is independent of backend/database availability.

Examples:

- map JS fails → text observatory list still works;
- weather API fails → observatory page remains;
- livestream status API fails → known feed remains linkable, status becomes unavailable;
- thumbnail fails → placeholder preserves card layout;
- session expires → public page remains, favourites require re-login;
- favourite mutation fails → local error + optimistic state rollback.

## 20. Performance principles

- optimize hero assets;
- lazy-load noncritical media;
- do not initialize heavy embeds before needed;
- cache rate-limited external metadata;
- avoid redundant API requests;
- keep public initial HTML meaningful;
- test on throttled network conditions.

## 21. Usability testing

Run small task-based usability tests with approximately 2–4 participants.

Candidate tasks:

- find an observatory in a given region;
- find an observatory without using the map;
- check live/feed status;
- check observing conditions;
- register/login;
- add an observatory to favourites;
- return to favourites.

Record:

- observed problem;
- evidence/behaviour;
- design change;
- retest result if available.

## 22. Security expectations

Planned baseline:

- secure password hashing (`Argon2` or `bcrypt`);
- backend validation;
- parameterized queries/ORM;
- secure cookie-based session configuration;
- CSRF mitigation for cookie-authenticated mutations;
- login rate limiting;
- security headers;
- restricted CORS where relevant;
- secrets in server environment variables;
- no API keys in frontend bundles;
- generic safe error responses;
- validate external API responses before use.

## 23. Out of scope unless explicitly approved

- microservices;
- Redis;
- GraphQL;
- message queues;
- complex notifications;
- social providers other than Google;
- large administrative CMS;
- arbitrary web scraping;
- PostGIS unless geographic queries justify it;
- Docker as a prerequisite for early local development.

## 24. Success definition

The project should be demonstrably usable even if optional external services are unavailable.

The final implementation should make it easy to explain:

- what is frontend vs backend;
- what belongs in PostgreSQL;
- how sessions work;
- how external APIs are accessed;
- how responses are validated/cached;
- how failures are isolated;
- how rendering/SEO were chosen;
- how responsive/accessibility decisions were tested.
