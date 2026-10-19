# AstroHUB — D2 homepage visual implementation

Implemented and verified 2026-10-18 against VISUAL_DESIGN_ARCHITECTURE.md, D2.

## Changes

- Copied the three supplied design assets from backend/src/assets into the required flat frontend/src/assets directory; retained existing originals. No new image generation was necessary.
- SiteLayout imports background.webp through Astro and renders a persistent, decorative, tinted background shared by all pages. Added reusable overlay color tokens.
- Home now uses one responsive, eagerly loaded vintage satellite through astro:assets Image, a gradient Hero overlay, editorial heading/CTA and a supporting caption. Removed the planet illustration from the Hero markup.
- Explore has a map/atlas-summary composition and a responsive, native location disclosure/list. Existing React island lifecycle, map controls, textual alternatives and data flow remain intact.
- Shared ObservatoryCard now has an optimized local image fallback, country eyebrow, serif title, compact heart control and refined panel hierarchy. Missing and broken previews retain the fallback. The same component serves Home and Account favorites.
- Card conditions show cloud cover with a native disclosure for other metrics and timestamps; source attribution remains visible. ConditionsSummary preserves all existing update selectors and state behavior.
- Added frontend/test/design-home.test.cjs for D2 browser verification.

## Verification

- npm run check: 70 files, 0 errors/warnings/hints.
- npm run build: passed, including catalogue prerender and optimized satellite/placeholder variants.
- Browser D2 check: passed at 1440x1000, 375x812, 320x568, 768x1024 and 1024x400. Verified no-JS content, satellite priority, background/overlay, no text/art overlap, no horizontal overflow, long-gallery access at 200% text, working fallback images, deferred map, local tile failure, reduced motion and compact favorite mutation with controlled responses.
- npm run test:conditions-browser: passed against port 4323. Verified deferred aggregate read, retry, malformed/partial cache, DOM/focus/personal-state preservation, detail states, attribution/timestamps and no-JS core.
- Screenshots visually inspected: desktop and narrow Hero, desktop catalogue, Explore with intentionally blocked tiles. Stored under frontend/test-results/d2-*.png. Tile failures in this check were simulated; no claim of live tile/provider validation is made.

## Remaining scope

D3 applies the full visual composition to Detail and Account. D4 remains the final cross-page responsive visual QA. Real observatory photos are not present in the catalogue model yet; all current cards consistently use the approved fallback. Deployment selection and usability participant observations remain separate tasks.
## Reference refinement — 2026-10-18

The initial D2 implementation was not visually accepted by the user. Functional checks did not establish fidelity to the intended mockup. Three user screenshots are now the visual comparison reference; visual acceptance is separate from automated verification.

Changed files in this refinement:
- frontend/src/styles/design-system.css and layouts/SiteLayout.astro: lighter background tint, top-aligned persistent art and shared map colors.
- frontend/src/components/NavigationDeck.astro: star + Astro/HUB wordmark, larger wide header and reference-scale logo; existing centered navigation geometry, destinations and density rules retained.
- frontend/src/pages/index.astro: reference copy, typography, whitespace, text CTA and right-hand editorial block; approved single satellite retained.
- frontend/src/components/ObservatoryCard.astro, ObservatoryGrid.astro and LocationNavigation.astro: three wider cards at reference width, larger serif titles, 3:2 previews, revised padding and simpler location disclosure.
- frontend/src/components/ObservatoryMap.tsx, ExploreMap.astro and lib/leaflet-map.ts: selected-observatory panel driven by marker selection or native dropdown, coordinates/source types/detail link from the existing snapshot, dark atlas styling and revised world bounds. No new catalogue fetch or provider change.
- frontend/src/assets/world-land.json: existing Natural Earth ne_110m_land from the earlier local prototype, used as a local low-zoom silhouette and tile-outage fallback. Leaflet/OSM remains the map implementation. Natural Earth public-domain terms checked at https://www.naturalearthdata.com/about/terms-of-use/ ; visible attribution retained. No new dependency.
- frontend/test/design-home.test.cjs: added marker/picker panel synchronization checks. Existing map/home test selectors now specifically target the location disclosure rather than every summary element.

Verification: final Astro check has zero errors/warnings/hints; final build passed. D2 browser checks passed at five widths, including 200% text, no-JS, deferred map, tile failure and compact favorite mutation. Map-data unit tests passed; conditions-browser passed. Shell browser suite passed all 290 cases. Production Home and Catalogue screenshots at 1403x906 were inspected beside the user reference; five-viewport screenshots remain under frontend/test-results/d2-*.png.

Remaining visual/content differences are explicit: the approved satellite replaces the reference planet; current catalogue previews remain the approved fallback because the catalogue does not supply photos. Reference demo weather/live values, retired catalogue entries and a fabricated signed-in profile are not copied. D3/D4 remain separate; user visual acceptance is not asserted by these checks.
Final production map regression: npm run test:map passed (production 4324 + development fixtures 4323), including grouping, keyboard/Space/detail navigation, touch, local tile/library/hydration failures and no-JS alternatives.
