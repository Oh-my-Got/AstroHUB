# Observatory Live — Testing and Failure Behaviour

This document defines expected behaviour before implementation details are allowed to decide it accidentally.

The target architecture is specified by [Home](HOME_PAGE_ARCHITECTURE.md),
[Navigation](NAVIGATION_ARCHITECTURE.md), [Observatory detail](OBSERVATORY_DETAIL_ARCHITECTURE.md)
and [Account](ACCOUNT_ARCHITECTURE.md). ADR-021–024 reconcile these contracts.
These are implementation requirements, not evidence of completed implementation.

## 1. Principle

A dependency failure should remove only the functionality that truly depends on that dependency.

Stable catalogue content is more important than optional enrichment.

## 2. Failure matrix

| Failure | Expected surviving functionality | Expected UI |
|---|---|---|
| Hero planet asset missing | background, headline, navigation | decorative image absent/placeholder if meaningful |
| Background asset issue | full document still usable | CSS fallback background |
| Map JS/library fails | catalogue and text observatory links | "Map unavailable" + text list |
| Open-Meteo timeout | full observatory page | stale conditions if available, otherwise unavailable |
| Open-Meteo malformed response | full observatory page | conditions unavailable; no fake zeroes |
| YouTube/live API timeout | known feed remains | live status unknown/unavailable |
| YouTube/live 429 | known feed remains | cached/stale status or unknown |
| One feed fails | other feeds remain | error local to that feed |
| Thumbnail 404 | card layout/content remains | stable placeholder |
| Real player fails | detail page remains | provider/player unavailable + source link if appropriate |
| Session expires | all public content | re-login state for private action |
| Favourite mutation fails | page remains | local error + optimistic rollback |
| Backend offline | built home remains usable | runtime detail core returns 503; account dependency failure is 503 |
| PostgreSQL offline | built home survives; no false existence claims | runtime core/store dependency returns 503, never 404/anonymous/empty |
| JavaScript disabled | public text/navigation links | no interactive map/widgets; readable core |
| Slow network | public HTML first | delayed/lazy optional media |

## 3. Semantic state rules

### Unknown is not negative

Never convert an API error to a false domain statement.

Incorrect:

```text
provider request failed -> OFFLINE
```

Correct:

```text
provider request failed -> STATUS UNAVAILABLE / UNKNOWN
```

Incorrect:

```text
missing cloud_cover -> 0%
```

Correct:

```text
conditions unavailable
```

## 4. Widget state model

Dynamic widgets should normally support:

- `loading`
- `success`
- `stale`
- `unavailable`

Some widgets may also need:

- `empty`
- `offline`
- `scheduled`
- `unauthenticated`

Do not use one generic "error" state if it changes the meaning of the domain.

## 5. Cache testing

For detail enrichment / independent provider-refresh paths test the cases below. Home/account cache-only reads must never trigger provider refresh, including on missing or stale cache.

### Fresh hit

- first request fills cache;
- second request within TTL does not call provider;
- timestamp is preserved correctly.

### Expired + provider success

- expired cache triggers provider;
- normalized value replaces cache.

### Expired + provider failure + stale exists

- stale value is returned;
- UI labels stale state;
- last-updated timestamp is visible/available.

### Expired + provider failure + no cache

- widget becomes unavailable;
- stable page remains.

## 6. API aggregation testing

If a route combines independent sources, test mixed outcomes:

```text
weather success + live failure
weather failure + live success
both success
both failure
```

Useful successful values must not be discarded because an unrelated call failed.

Avoid all-or-nothing promise aggregation when partial success is meaningful.

## 7. Database failure testing

Development-only tests should cover:

- DB connection failure;
- unknown observatory slug;
- FK violation;
- duplicate favourite;
- duplicate user email;
- transaction failure if transactions are introduced.

Expected:

- safe status code;
- safe error body;
- no stack trace/secrets;
- UI state is predictable.

## 8. Authentication/session testing

Test:

- register valid user;
- duplicate email;
- invalid email/input;
- wrong password;
- login success;
- session persists across reload;
- protected action without session;
- expired session;
- logout;
- replay of invalid/old session cookie if relevant.

## 9. Favourite interaction testing

If optimistic UI is used:

1. click favourite;
2. UI updates optimistically;
3. backend failure is simulated;
4. UI rolls back;
5. user sees concise local feedback.

Never leave the UI showing a state that was not persisted.

## 10. Responsive test matrix

Test layout, not device branding.

Minimum useful set:

- ~320px narrow viewport;
- common phone portrait;
- phone landscape;
- tablet-like portrait;
- tablet-like landscape;
- laptop width;
- wide desktop;
- 200% browser zoom;
- enlarged text.

Check:

- nav position;
- nav overlap;
- map size;
- text map alternative;
- card wrapping;
- long observatory names;
- fixed controls;
- media aspect ratio.

## 11. Keyboard/accessibility test

Without using a mouse:

- reach every primary navigation item;
- reach observatory text alternatives;
- open a detail page;
- operate login/register forms;
- operate favourite action;
- identify focused element;
- bypass map interaction;
- reach media controls/links where applicable.

Map marker pointer interaction is never the sole route.

## 12. Reduced motion

With `prefers-reduced-motion: reduce`:

- hero still readable;
- anchor navigation works;
- no large slide/fade choreography required for comprehension;
- no content remains hidden waiting for animation.

## 13. JavaScript-disabled check

Expected public baseline:

- stable navigation links;
- hero text;
- observatory catalogue/core links;
- public observatory core information.

Expected unavailable enhancements:

- interactive map;
- dynamic conditions/live status;
- optimistic account enhancement; basic account forms/removal/Google flow must still work.

Account SSR, password login/register, Google flow, first-password setting, POST logout and removal work without JS. Both account anchors exist in anonymous/authenticated HTML. Home/detail favourite enhancement may require JS but must expose an honest account link/fallback.

## 14. Media/performance tests

Check network panel for catalogue page:

- no mass video-player initialization;
- thumbnails lazy-load where appropriate;
- heavy map/media is deferred where possible;
- hero assets are optimized;
- repeated page refresh does not burn external API quotas unnecessarily.

Test with throttled network.

## 15. Provider policy checklist

Before shipping a feed/provider:

- [ ] embedding permitted;
- [ ] thumbnail usage permitted;
- [ ] local caching permitted if used;
- [ ] attribution requirements recorded;
- [ ] API quota recorded;
- [ ] refresh interval respects provider;
- [ ] fallback official link available where appropriate.

## 16. Manual demo failure scenarios

Useful coursework demonstration scenarios:

1. Disable/replace weather API key or endpoint:
   - core page survives;
   - conditions show unavailable/stale.

2. Simulate live API failure:
   - feed still listed;
   - status becomes unknown, not offline.

3. Disable map script:
   - text list still navigates.

4. Expire session:
   - public content remains;
   - favourite asks for login.

5. Break thumbnail:
   - card dimensions and label remain stable.

These scenarios provide visible evidence of UI/UX and reliability decisions.


## 17. Target-architecture acceptance (pending implementation)

These checks extend the matrices above; they are not passed test results.

- Rendering: static home has all sections/cards/text links; runtime detail has no getStaticPaths,
  sees changed core without rebuild, returns real 404/503 and noindex errors. Slow weather,
  status and session enrichment do not delay core HTML. Account returns correct SSR state.
- Aggregation: grow catalogue/favourites and record request/query counts. One home cache read,
  aggregate favourite IDs, one account owner-scoped JOIN plus optional cache batch; no
  per-card queries or provider calls from home/account, including stale/missing cache.
- Deferred resources: Hero-only viewport downloads no map library/tiles; direct Explore
  anchor triggers map loading. No player SDK/iframe/media/preconnect before explicit
  activation, even after hover, scroll, idle and hydration. Source links survive failures.
- Navigation: aspect-ratio placement including square, independent container density,
  ordered states, geometric centre/equal slots, one DOM, no JS adaptation, 44px targets.
- Scroll: one active root, main keyboard scrolling/skip link, direct anchors/history/back,
  long gallery, safe areas, fallback to document scrolling in short height. No detail/account
  snap or doubled deck offsets; text zoom 200%, page zoom 400%, fallback fonts and no JS.
- Google: known/new sub, same-email conflict without auto-link, explicit ownership-checked
  link, cancellation, invalid/replayed state/nonce, session/user change mid-flow and UNIQUE race.
- Sessions: expired/revoked/malformed cookies, store outage 503, atomic rotation under
  parallel requests, logout with response in flight, lineage revocation and bfcache restore.
- First password: recent-auth recheck of the same Google sub; conditional write cannot
  overwrite an existing hash, concurrent second submission conflicts; rotate on success.
- Favourites: no-JS idempotent POST/303 removal, deterministic order/focus rollback,
  independent parallel operations, last-card removal, timeout/retry, 401 clears stale
  personal DOM, old response cannot update a new user/list. Query failure is not empty.
- Return context: password login/register and Google preserve allowed returnTo/hash and
  pending desired add, not toggle; reject external/protocol-relative targets and prevent
  replay loops when an observatory disappears.
- Privacy: account/auth responses private/no-store; no personal data in shared HTML/cache,
  CSRF/Origin and ownership enforced, tokens/passwords absent from output and logs.

## 18. Development incidents

### 2026-11-25 — ALMA catalogue update broke the homepage

- **Observed.** The local homepage displayed `Cannot build the public catalogue`. The public
  catalogue endpoint selected `camera_label` and `preview` before the local PostgreSQL schema
  had those columns. PostgreSQL logged `column observatories.camera_label does not exist`.
- **Additional defect.** The apostrophe in `ALMA's` broke the quoted description in both the
  TypeScript catalogue import and the SQL migration.
- **Resolution.** Corrected the quoting in both files, applied the migration to the local
  database and restarted the development servers. In Chrome, the homepage loaded and the ALMA
  card showed the new preview and `Observatory site webcam`. Both type checks, 11 focused tests
  and migration execution on a separate PostgreSQL database also passed.
- **Lesson.** For a catalogue change that adds columns, verify the migration against the
  previous schema and apply it before starting the backend that queries those columns. Check
  `GET /api/observatories` and reload `/` against the migrated database. Type checks can pass
  while the running database still has the previous schema.

[Catalogue import](../backend/src/catalogue-live.ts) ·
[Catalogue media migration](../backend/prisma/migrations/20261125110000_catalogue_card_media/migration.sql)
