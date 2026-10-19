# AstroHUB — D1 design foundation

Implemented and verified 2026-10-18. Contract: [Visual Design Architecture](VISUAL_DESIGN_ARCHITECTURE.md), D1. Naming decision: ADR-031.

## Changes

- Added frontend/src/styles/design-system.css: semantic palette, serif display and system sans-serif UI roles, spacing, border/radius and interaction/state tokens.
- Imported the foundation in SiteLayout; migrated existing Astro component colors to shared roles, including navigation, cards, map controls, conditions, media and account controls. Light Leaflet surfaces retain separate readable text/link roles.
- Renamed visible branding, accessible home link and public/account page metadata to AstroHUB. Updated affected browser test selectors, README and DECISIONS.
- Constrained native form controls to available width after testing revealed overflow with 200% text on a 320px viewport.

## Verification

- npm run check: 69 files, 0 errors, 0 warnings, 0 hints.
- npm run build: passed, including real catalogue prerendering; repeated after the form-control fix.
- npm run test:shell: passed, 290 browser cases against a separate development server on port 4322. Covers no-JS, keyboard, anchors/history, account names, safe areas, zoom/reflow, forced colors and reduced motion. Used bundled Playwright through NODE_PATH without installing dependencies.
- Focused browser checks: Home, Account and Detail at 375/768/1440px; AstroHUB titles, display font, palette token and absence of horizontal document overflow passed. Desktop and narrow Home screenshots visually inspected.

## Remaining scope

D2: approved background.webp, Hero overlay, vintage satellite and full homepage/card composition. The existing planet illustration is temporary inherited artwork, not the approved final Hero. D3: Detail/Account composition. D4: final responsive visual QA. This slice does not complete usability sessions or choose deployment.