# Observatory Live — Visual Design Architecture

Status: validated design contract for Codex implementation.
Purpose: translate the approved mockup and current asset decisions into concrete implementation guidance without re-describing the full functional architecture.

---

## 1. Scope of this document

This document defines the **visual system and asset usage rules** for Observatory Live.
It complements:

- `HOME_PAGE_ARCHITECTURE.md`
- `NAVIGATION_ARCHITECTURE.md`
- `ACCOUNT_ARCHITECTURE.md`
- `OBSERVATORY_DETAIL_ARCHITECTURE.md`

This file is about **how the site should look and how visual assets should be integrated**, not about business logic.

---

## 2. Visual direction

The approved direction is:

- **editorial astronomy**;
- **dark celestial document**, not a generic SaaS dashboard;
- elegant, atmospheric, slightly vintage cosmic mood;
- calm, refined, readable, with strong hierarchy and restrained decoration.

The visual language should feel closer to:

- an editorial astronomy feature;
- a celestial atlas;
- a refined observatory catalogue;

and **not** like:

- glossy sci-fi UI;
- neon hacker interface;
- cartoon space app;
- heavy shadowed dashboard.

---

## 3. Core visual principles

1. **Typography, spacing, and hierarchy** do most of the work.
2. Decorative imagery supports composition but must not overpower content.
3. Borders and contrast should remain subtle but clear.
4. Background art is persistent and atmospheric.
5. Content readability always wins over decoration.
6. The same visual language must apply across Home, Explore, Observatories, Account, and Detail pages.

---

## 4. Color foundation

Approximate validated palette extracted from the approved mockup:

- Deep navy background: `#0E1C31`
- Dark surface / card background: `#0D263E`
- Warm ivory display text: `#FDF5E4`
- Muted gold accent: `#EDD39B`
- Slightly richer gold accent: `#F3D39A`
- Secondary text / muted interface text: `#BDCBD9`
- Thin cold border tone: subtle desaturated blue-gray derived from the surfaces

Codex should convert these into reusable CSS variables / design tokens.

### Token intent

Suggested role categories:

- `--color-bg`
- `--color-surface`
- `--color-surface-alt`
- `--color-text-primary`
- `--color-text-secondary`
- `--color-accent`
- `--color-border`
- `--color-focus`
- `--color-live`
- `--color-stale`
- `--color-error`

Exact final values may be fine-tuned during implementation, but the overall mood must remain close to the approved mockup.

---

## 5. Typography

### Typography roles

Use two clear families/roles:

1. **Display serif**
   - large hero headlines;
   - observatory card titles;
   - major section titles;
   - detail page title.

2. **UI / body sans-serif**
   - navigation;
   - supporting text;
   - card metadata;
   - buttons/links;
   - status labels.

### Typographic intent

- Serif text provides the editorial/celestial identity.
- Sans-serif text provides clarity and interface stability.
- Uppercase eyebrow labels and small navigation accents are valid and desirable.
- Avoid over-decorated fonts or too many font families.

### Rules

- Preserve strong hierarchy between eyebrow, title, supporting text, and meta text.
- Do not reduce all typography to one neutral UI look.
- Keep line lengths readable.
- Ensure sufficient contrast and visible focus styles.

---

## 6. Surfaces, borders, and depth

### Surface treatment

- Cards and interface blocks should feel like calm dark panels.
- Borders should be thin and subtle.
- Heavy shadows are generally unnecessary.
- Depth should come from contrast and spacing, not big blur effects.

### Desired look

- soft dark navy surfaces;
- refined light text;
- occasional gold accents;
- minimal but elegant framing.

---

## 7. Shared layout tone

The site should look like **one composed document**, not several disconnected features.

### Persistent background

The cosmic background is shared across the experience.

### Section-specific composition

- Hero is the most decorative/composed section.
- Explore is structured around the map and supporting observatory summary.
- Observatories is more systematic and grid-based.
- Account and Detail pages inherit the same visual language without copying the exact Hero composition.

---

## 8. Approved current asset strategy

### Current asset storage decision

Because the current asset count is small, do **not** create unnecessary subfolders.
Use a flat asset structure for now.

Store current design assets directly in:

```text
src/assets/
```

### Current validated file names

The current asset set is:

- `src/assets/background.webp`
- `src/assets/sputnik.webp`
- `src/assets/observatory-placeholder.webp`

Additional files may be added later, but do not restructure into nested folders unless the asset count genuinely grows enough to justify it.

### Asset processing rule

Assets should remain inside `src/assets` so Astro can optimize and manage them.
Do not move these files to `public/` unless a direct raw URL is specifically required.

---

## 9. Current hero asset decision

### Chosen direction

For the current implementation pass, the Hero section should use:

- the existing shared background;
- a **single central decorative asset**;
- that central asset should be a **vintage-style satellite** rather than a new large planet.

This is an intentional design decision.

### Why

- It differentiates the Hero from a generic “ringed planet” landing page.
- It ties more directly to observatory / discovery / space instrumentation themes.
- It can serve as a strong focal point without needing multiple decorative objects.

### Styling requirement for the hero satellite

The satellite must feel:

- decorative;
- refined;
- editorial;
- slightly vintage;
- visually compatible with the dark celestial background.

It must **not** feel:

- emoji-like;
- cartoonish;
- glossy 3D;
- toy-like;
- brightly futuristic.

---

## 10. Hero composition rules

### Composition model

The Hero should be composed from layers:

1. persistent background image;
2. overlay tint / composition helper layer;
3. decorative central asset (vintage satellite);
4. semantic HTML text and CTA;
5. optional supporting text block.

### Overlay decision

The Hero **should use a semi-transparent overlay** above the background and below the main decorative asset/text.

Purpose:

- improve text readability;
- reduce visual noise from the busy background;
- help composition without replacing the background;
- create more separation between left text content and right decorative mass.

### Overlay characteristics

- dark navy or blue-toned;
- semi-transparent;
- preferably gradient-based rather than perfectly flat;
- stronger on the text side if needed;
- lighter where the decorative asset sits if needed.

### Rules

- The overlay must support the text, not muddy the whole Hero.
- It should not destroy the celestial mood.
- Decorative asset and text must remain visually dominant over the background.

---

## 11. Homepage visual structure

The visual target of the homepage is:

### `#home`

- strongest editorial composition;
- large serif headline;
- supporting copy;
- CTA or scroll-forward affordance;
- one major decorative hero asset;
- atmospheric but readable.

### `#explore`

- large map area;
- observatory summary panel or selected observatory information;
- clear structural composition;
- still visually integrated with the same background.

### `#observatories`

- heading + optional catalogue link/action;
- observatory card grid;
- cards provide the main catalogue feeling;
- spacing and card proportions matter more than extra decoration.

---

## 12. ObservatoryCard visual contract

The shared `ObservatoryCard` should reflect the approved mockup.

### Card features

- preview image at the top;
- favourite heart in the preview corner;
- optional label chip/status chip on the image;
- region/location eyebrow;
- serif observatory title;
- location and metadata;
- cached enrichment snippet (e.g. cloud cover);
- subtle supporting text.

### Visual tone

- strong image-to-text hierarchy;
- dark lower card body;
- elegant serif title;
- gold used as accent, not everywhere;
- readable muted metadata.

### Reuse rule

This same visual component must be reusable on:

- homepage catalogue;
- account favourites.

Do not create a separate visual card family for favourites unless a concrete requirement emerges.

---

## 13. Navigation appearance

The navigation deck is already architecturally specified elsewhere.
Visually, it should remain:

- clean;
- calm;
- integrated with the site palette;
- slightly elevated from the page through contrast, not through heavy effects.

The mockup direction shows a dark navigation deck that remains elegant and readable.
Codex should align implementation with the approved visual references while preserving the structural rules from `NAVIGATION_ARCHITECTURE.md`.

---

## 14. Placeholder image guidance

`observatory-placeholder.webp` is the approved current fallback for missing preview images.

Rules:

- it should visually blend with the site palette;
- it should not look broken or generic browser-default;
- it may be lightly tuned via CSS if required;
- it should be used consistently when a preview image is unavailable.

---

## 15. Responsive visual rules

### General principle

Responsive behaviour should preserve **hierarchy and composition**, not merely scale everything down.

### Rules

- Hero decorative asset must reflow or resize without covering key text.
- Large headings may scale but should remain elegant and readable.
- Decorative content may be reduced or repositioned on narrow layouts.
- Explore layout may stack or compress, but must remain visually coherent.
- Card grid should remain clean and balanced at all sizes.
- Visual spacing must stay intentional.

### Do not

- preserve desktop composition at the cost of readability;
- let decorative art obscure content;
- rely on fixed pixel-perfect placement that breaks across viewports.

---

## 16. Accessibility constraints for design

All visual work must still respect accessibility constraints.

### Required

- sufficient contrast for primary and secondary text;
- visible focus state;
- readable text over decorative imagery;
- support for reduced motion;
- no content hidden only through ambiguous decoration.

### Important

Beauty does not override readability.
If decoration conflicts with accessibility, adjust decoration.

---

## 17. Implementation invariants

Codex must treat the following as invariants:

1. Keep the visual system token-based.
2. Do not hardcode many near-duplicate colors across components.
3. Use the current flat `src/assets/` structure.
4. Use `background.webp` as the persistent cosmic background.
5. Use a semi-transparent Hero overlay to support composition/readability.
6. Use one main decorative Hero asset for the current pass.
7. That Hero asset is a **vintage satellite**, not a planet.
8. Keep `observatory-placeholder.webp` as the fallback preview asset.
9. Reuse the same ObservatoryCard visual family across Home and Account.
10. Preserve the approved editorial astronomy mood.

---

## 18. Do-not rules

Codex should **not**:

- replace the design with a generic modern SaaS dark UI;
- add unnecessary extra decorative assets everywhere;
- introduce bright neon accents;
- switch the Hero back to a planet-centric composition without user approval;
- create nested asset folders prematurely;
- move current assets out of `src/assets` without a concrete reason;
- hardcode layout positions so tightly that responsive behaviour becomes brittle;
- overload cards with excessive shadow or glossy effects.

---

## 19. Current open visual tasks

The following design tasks remain open:

1. Define the final reusable design tokens in code.
2. Integrate the approved background as the persistent site background.
3. Implement the Hero overlay layer.
4. Generate and integrate the vintage Hero satellite asset.
5. Apply the visual system to shared cards/grid.
6. Apply the same visual language to Detail and Account pages.
7. Run a final responsive visual QA pass.

---

## 20. Suggested workplan slices for design

These are not architecture milestones; they are practical implementation groupings.

### D1 — Design foundation

- tokens;
- typography roles;
- spacing/border/surface rules;
- shared states.

### D2 — Homepage visual implementation

- Hero composition;
- Hero overlay;
- vintage satellite integration;
- Explore visual composition;
- Observatories section composition;
- final ObservatoryCard styling.

### D3 — Detail and Account visual application

- apply the same design language to the detail template and account page.

### D4 — Responsive visual QA

- desktop;
- narrow mobile;
- tablet;
- wide desktop;
- zoom / long content / fallback states.

---

## 21. Final summary

The current approved visual direction is a **dark editorial astronomy interface** built around:

- a persistent celestial background;
- refined serif + sans-serif typography;
- warm ivory and muted gold accents;
- subtle dark card surfaces;
- a Hero section supported by a semi-transparent overlay;
- one main decorative Hero asset;
- that Hero asset being a **vintage satellite**;
- a flat `src/assets/` file structure for the current small asset set.

This document should guide implementation decisions for the current visual pass.
