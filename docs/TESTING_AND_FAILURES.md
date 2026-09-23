# Observatory Live — Testing and Failure Behaviour

This document defines expected behaviour before implementation details are allowed to decide it accidentally.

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
| Backend offline | prerendered public content where available | dynamic widgets unavailable |
| PostgreSQL offline | already generated public pages may survive | runtime DB features unavailable |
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

For each cached integration test:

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
- some session interactions depending on implementation.

The exact baseline may evolve, but public core content must remain meaningful.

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
