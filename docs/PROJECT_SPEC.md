# Observatory Live — Project Specification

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

- `/` — vertically scrolling main document
- `/observatories` — observatory catalogue
- `/observatories/[slug]` — public observatory detail
- anchors on `/`:
  - `#home`
  - `#map`
  - `#observatories`

### Session/user

- `/login`
- `/register`
- `/favorites`
- `/profile` or equivalent minimal account page

Exact route names may change, but the distinction between public catalogue pages and session-only pages should remain.

## 4. Home page

The home page is one normal vertically scrolling document, not a scroll-hijacked slideshow and not primarily an SPA.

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

### 4.3 Observatory grid

A responsive grid of observatory cards.

A card may include:

- preview image/thumbnail/placeholder;
- observatory name;
- location;
- supported feed type;
- live/status badge if known;
- link to detail page.

Do not autoplay multiple livestream players in the grid.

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

Dynamic failure must not remove stable/core content.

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

- register;
- login;
- logout;
- persistent server-side session;
- authenticated favourites.

Not required unless scope changes:

- social login;
- avatars;
- email verification;
- password-reset email workflow;
- complex profiles;
- notifications.

The purpose of sessions is to support meaningful user state, especially favourites.

## 10. Responsive behaviour

Do not model responsiveness as three hardcoded products called "phone/tablet/desktop".

Layout changes are based on available space.

Two main compositions are expected:

### Narrow layout

- bottom fixed navigation;
- map + visible textual observatory list;
- stacked content;
- grid collapses naturally;
- safe-area spacing respected.

### Wide layout

- top fixed navigation;
- large map;
- text list accessible through dropdown/list toggle;
- wider grid/content layout.

A portrait tablet may use the narrow composition.
The same tablet in landscape may use the wide composition.

The final breakpoint is selected after real layout testing, not from a device-name convention.

## 11. Navigation

One logical navigation component, presented differently by layout.

Expected items:

1. Home
2. Explore
3. Observatories
4. Favorites
5. Profile/Login

Do not exceed 5–6 primary links without a clear reason.

Wide:

- fixed top navigation.

Narrow:

- fixed bottom navigation;
- account for safe-area inset;
- content must never be covered by the fixed nav.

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

- use normal browser/document scrolling;
- arrow navigation uses real anchor links;
- smooth scrolling is progressive enhancement;
- no interception of the mouse wheel to simulate slides;
- section transitions may use opacity and small translations;
- transitions should remain subtle;
- respect `prefers-reduced-motion`.

If motion is unavailable or disabled, navigation and content still work.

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

- real player/embed loaded only when appropriate;
- preferably after explicit user intent where practical.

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

Session-only pages such as favourites/profile are not primary SEO targets.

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
2. prerendered public/core HTML;
3. backend + PostgreSQL runtime functionality;
4. external API enrichment;
5. third-party media playback.

Failure of a lower-priority enrichment layer should not remove higher-priority stable content.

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
- social login;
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
