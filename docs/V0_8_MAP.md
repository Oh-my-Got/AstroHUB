# V0.8 — React map verification

Verified on 2026-10-07. All V0.8 Verify/Exit criteria pass; V0.9 is not implemented.

## Implementation

- User-approved Leaflet 1.9.4 + official Astro React integration, recorded in ADR-026. OpenStreetMap raster tiles with visible attribution, ordinary browser caching/referrer behaviour and no prefetch/offline download. See [Leaflet](https://leafletjs.com/download.html) and [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).
- ExploreMap uses client:visible with a 100px margin. React, the dynamically imported Leaflet module, its injected stylesheet and tiles load only near Explore. Initial SSR provides a reserved map container and independent ordinary location/detail links.
- The island receives only the embedded catalogue element ID. It projects public identity/valid coordinates from the same snapshot as the cards, without another catalogue request or duplicated coordinates in props. Missing/invalid coordinates remain in the list/grid; zero coordinates are valid.
- Nearby markers share a safe DOM popup with every detail link and an explicit zoom action. Marker Enter/Space, named 44px controls, focus outlines and Tab navigation work. Drag/pinch/arrow panning requires explicit interaction; Escape disables it. Wheel and passive touch gestures scroll the page. Zoom, popup positioning and keyboard panning do not animate.
- Narrow layouts expose the list; wide layouts use native details/summary. A previously closed wide disclosure becomes visible after narrowing even without JS. Library, hydration and tile failure leave list/grid/detail navigation intact.
- Development-only map fixture covers zero, missing/invalid coordinates, nearby/separate markers, long names and literal HTML. The production route returns 404. Automated tile requests are intercepted locally; public OSM servers are not driven by browser tests.

## Verification

From frontend, with the existing backend on port 3001, Astro dev on 4321 and standalone production on 4322:

- npm run check: 49 files, zero errors/warnings/hints.
- npm run test:map-data: 2 unit tests pass (coordinate projection and nearby grouping).
- npm run build: passes against the existing PostgreSQL catalogue.
- npm run test:map: passes. Hero request tracing confirms no React/map/library/styles/tiles before Explore; direct Explore loads them. Keyboard/Space/detail navigation, immediate keyboard pan, Tab/Escape, wheel scroll, touch controls and a native CDP touch swipe pass. Viewports 1280x800, 375x812, 320x568 and 800x800 include reduced motion and no horizontal overflow. Controlled missing/all-missing coordinates, grouped safe popups, tile/library/hydration aborts, no-JS responsive disclosure and production fixture exclusion pass. Deferred Leaflet CSS preserves centered marker labels.
- npm run test:home: 5 no-JS viewport/scroll-root cases plus long/empty fixture, zoom/spacing, anchors/history and production redirect pass.
- npm run test:shell-production: 20 no-JS page/viewport cases, HTTP errors and shell/history checks pass.
- npm run test:home-build: controlled build snapshot, optional-cache failure and core failure checks pass with the React integration.
- node scripts/verify-seo.mjs: local unindexed build passes.
- npm audit: zero vulnerabilities after updating the compatible transitive sharp patch.
- git diff --check: passes. Wide/narrow screenshots were inspected; they use local tile stubs rather than geographical imagery.

Browser scripts use the existing Playwright runtime via NODE_PATH. MAP_TEST_URL and MAP_DEV_URL override their local defaults. Ignored frontend/test-results contains map.json and wide/narrow screenshots.

No blockers remain. Account/authentication and live-provider integration are outside this slice.
