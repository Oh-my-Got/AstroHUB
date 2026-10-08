# V0.5 shared shell and navigation

V0.5 completed 2026-10-07: implementation, Verify and Exit passed. The user approved the
measured density and height-fallback values on the same date. Active slice is V0.6, not started.

## Changes

- SiteLayout.astro owns the document, PageHead, skip link, one named/focusable main, local
  CSS space background, viewport Grid and document-scroll height fallback.
- NavigationDeck.astro and lib/navigation.ts own one semantic navigation DOM and typed
  destinations/account states. Placement is aspect ratio only (square is wide); density
  uses named inline-size container queries, with five ordered transitions and structural
  reflow. Targets remain at least 44×44px. No runtime sizing JS or new framework/dependency.
- Existing home, catalogue, runtime detail and detail error views use the layout.
  Home has real #home/#explore/#observatories anchor targets with honest text fallbacks;
  gallery/map work remains V0.6/V0.8. The current catalogue route is retained.
- /account/ is a noindex destination shell with #account/#favorites and honest unavailable
  functionality. It is not authentication/session/account implementation; public navigation
  state is unknown, never silently guest. Real account SSR belongs to V0.9.
- /test-fixtures/shell/ renders guest/Profile/unknown and long content only in development;
  the production route returns 404. It contains no real sessions/users.
- All account hrefs honor the existing trailingSlash:always policy. Sitemap excludes the
  noindex account placeholder; configured-site and local SEO checks were adapted accordingly.

Approved measured values and their calculations live next to the component in
[NavigationDeck.measurements.md](../frontend/src/components/NavigationDeck.measurements.md).
The approval is recorded in ADR-022. No V0.5 blockers remain.

## Verification evidence

Passed on local Chrome with English (the only supported locale), system-ui and Arial fallback:

- 290 browser cases: every density/reflow threshold at ±1 CSS px and intermediate widths,
  guest/Profile/unknown, wide/portrait/square, centred wide group, equal portrait slots,
  at least 44px targets, no clipping/overlap or horizontal document scroll.
- D0–D4 keep 16px text; D5 alone uses 14px. Brand/account accessible names survive hidden
  visible labels. Bold/current widths were measured conservatively in the intrinsic fixture.
- No-JS native Tab sequence, skip-to-main focus and PageDown scrolling; direct home fragments,
  Favorites anchor, same-document and cross-document back/history. The missing-trailing-slash
  link failure found during verification was corrected before the successful run.
- Actual safe-area env() override with top44/bottom34/left30/right20: safe content is centred,
  and vertical insets are counted once for each placement. Forced colors, reduced motion,
  CSS fallback without container queries and keyboard-reduced viewport preserve access/focus.
- 200% text enlargement tested separately from page zoom, 320px reflow, text-spacing overrides,
  240px short viewport and height fallback boundary at 575/576/577px. Long fixture content
  has one active scroll root, readable content and no inherited snap.
- Actual Chrome 400% page zoom in an isolated test profile: initial content width1280 becomes
  CSS width320, devicePixelRatio4, unchanged 16px computed root font, no horizontal overflow,
  document-scroll fallback and all 44px targets. No user Chrome profile was changed.
- Visual screenshots reviewed for wide, portrait, narrow/reflow and 200% text cases. Numeric
  contrast ratios: deck text15.87:1, main links12.34:1, focus12.97:1, deck border3.97:1.
- 20 production page/viewport browser cases with JS disabled: home, catalogue, database-backed
  detail/feeds, real 404 detail error and account shell. One shared deck/main/H1 per page;
  no horizontal scroll, all targets accessible; fixtures return404; anchors/history work.
- Astro check: zero errors/warnings/hints. Production build and SEO passed with fixture origin
  and without SITE_URL. Production SSR and real PostgreSQL→backend→Astro regression tests
  passed, retaining V0.4 core freshness and error contracts.

The original no-JS test harness waited on a injected style-load callback that cannot run with
scripts disabled; style injection was changed to synchronous driver DOM updates. Tests now
finish and pass. These driver measurements are development/test code, never page sizing logic.

## Reproduce

Use the existing V0.4 database/backend/build startup. For browser tests, start Astro dev at4321
and an already-built production Astro at4322 with HOST/PORT/BACKEND_URL configured. Use an
installed Chrome and Playwright; Codex exposes bundled Node packages through
load_workspace_dependencies, so no project browser-testing dependency was added.

From frontend/:

~~~powershell
$env:NODE_PATH = '<Node packages path returned by load_workspace_dependencies>'
$env:SHELL_BROWSER = 'chrome'
npm run measure:navigation
npm run test:shell
npm run test:page-zoom
$env:SHELL_PRODUCTION_URL = 'http://127.0.0.1:4322'
npm run test:shell-production
npm run check
npm run test:ssr
npm run test:database-ssr
~~~

Browser JSON/screenshots and isolated Chrome profiles are local ignored test-results/ artifacts.
Other environments may install Playwright as an external development tool and select an installed
Chromium channel with SHELL_BROWSER. See V0_4_RUNTIME.md for both SITE_URL build/SEO modes.

Approval was recorded in ADR-022, all V0.5 workplan tasks were completed, and Active slice
was advanced to V0.6. No V0.6 implementation was started.
