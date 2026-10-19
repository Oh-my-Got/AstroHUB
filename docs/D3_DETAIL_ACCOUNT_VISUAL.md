# AstroHUB — D3 Detail and Account visual application

Implemented and verified 2026-10-18. Follows the current D2 reference refinement and VISUAL_DESIGN_ARCHITECTURE.md D3, with existing Detail/Account rendering and behavior contracts retained.

## Changed application files

- frontend/src/layouts/SiteLayout.astro: optional editorial content width/padding for Detail and Account; default fixture layout and homepage composition remain unchanged.
- frontend/src/pages/observatories/[slug].astro: editorial title/country eyebrow, breadcrumb, description/actions, coordinate metadata, 2:1 media/sidebar layout, catalogue return and styled 404/503 states.
- frontend/src/components/ObservatoryMedia.astro: local decorative facade using the existing approved placeholder, refined source controls and captions. Initial HTML still has no iframe/player SDK; explicit activation remains required.
- frontend/src/components/DetailConditions.astro and FeedsList.astro: consistent dark panels, serif headings, gold eyebrows, readable state/attribution text and visible controls.
- frontend/src/pages/account.astro: editorial heading, Google option and side-by-side login/register forms; separate authenticated identity/security panels; full-width favorites with existing shared Grid/Card; responsive single-column layout. Form operations, hidden context, protections and SSR state handling are unchanged.

## Verification

- npm run check: 70 files; zero errors, warnings or hints.
- npm run build: passed, including prerender and image assets.
- npm run test:account: passed no-JS registration/login/reload/logout, first-password and Google-only UI, privacy, CSRF, expired state, layout/text-size/keyboard and store outage.
- npm run test:favorites: passed no-JS intended add/remove/empty state, shared state, optimistic rollback/focus, concurrent removals, cross-tab revocation, explicit return context and favorites-only failure isolation.
- npm run test:ssr: passed runtime core, HTTP status/metadata, known sources, invalid/missing feeds, timeout and malformed-data scenarios.
- npm run test:streams: passed no preactivation media, SDK failure/retry, switching/stale callbacks, player error/close, narrow layouts, no-JS sources and aggregate catalogue cache.
- Added frontend/test/design-pages.test.cjs: Account, Detail and 404 checked at 1403x906, 768x1024, 375x812, 320x568 and 1024x360, without JavaScript and with 200% text. No horizontal document overflow, one h1, accessible form focus and no inherited scroll snap/player.
- Desktop Account/Detail and narrow screenshots visually inspected. Desktop outputs: ../Web Proggraming/astrohub-d3-account.png and astrohub-d3-detail.png; narrow outputs and authenticated/favorites fixtures: frontend/test-results/.

Existing test adjustments: SSR now checks hemisphere-formatted coordinates and permits only first-party facade images. Concurrent favorite removals dispatch together within one browser task to avoid a pointer target moving during grid reflow; assertions of persistence/rollback/focus remain. Stream cache response listener is registered before navigation so a fast response cannot be missed.

## Remaining scope

D4 is the final integrated cross-page visual QA. User visual acceptance is separate from automated results. Media facade and catalogue cards still use the approved local placeholder when no curated photo is available; no live broadcast is implied. No deployment or authentication policy changes were made.