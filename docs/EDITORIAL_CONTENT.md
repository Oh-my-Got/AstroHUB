# Frontend editorial content

Approved scope: a static, validated presentation layer over the PostgreSQL catalogue. No CMS, database migration, catalogue import, provider research or runtime dependency is introduced.

## Contract and files

One JSON object per existing observatory slug in `frontend/src/content/observatories/<slug>.json`:

```ts
type ObservatoryEditorial = {
  displayName?: string;
  description?: string;
  locationDetail?: string;
  cameraLabel?: string;
  streamDescription?: string;
  review?: {
    reviewedAt: string;
    sources: Array<{ url: string; title: string; supports: string[] }>;
  };
};
```

All presentation fields are independently optional. The filename, not a field or video ID, supplies the existing slug. Supplied strings must be non-empty. Omit unavailable fields instead of supplying empty strings or null. A valid blank starting template is [editorial-template.json](editorial-template.json): `{}`. Copy it to the correct slug filename and add only approved fields; it is deliberately outside the loaded registry.

`description` serves the existing About paragraph and page metadata. There are no separate summary/history/specification fields. `cameraLabel` is free editorial text, not a taxonomy. `streamDescription` describes the primary observation experience at that observatory; a substantial primary-source change requires a separate editorial review. No feed-level editorial relationships are created.

When supplied, `review` requires a real `YYYY-MM-DD` date and at least one source. Each source has a non-empty title, a public HTTPS URL without credentials and a non-empty `supports` list naming presentation fields actually supplied in that record. Duplicate references and unknown fields are rejected. Review metadata records human review; validation does not establish factual accuracy. It is not rendered or included in the browser catalogue.

## Resolution and ownership

`src/lib/editorial.ts` owns validation and pure resolution. `src/lib/observatory-editorial.ts` loads and validates the JSON files through a build/server-only glob and exposes the shared resolver. New slug files are discovered automatically.

The homepage build and account favourites owner project normalized catalogue rows through this resolver. Cards, the country navigation, React selection/picker and Leaflet markers use that same projected dataset. The database `name` remains intact; optional `displayName` is a separate presentation field. Explicit editorial names are displayed verbatim, without the legacy compact-name transformation. Without an override, the existing compact card/map heading and full accessible-name behaviour remain unchanged.

The detail page resolves only after successful backend core validation. Editorial names supply headings, metadata and favourite accessible names. Descriptions supply About and metadata; location detail is appended to country in existing card/detail/map location text; camera labels replace existing card labels; stream descriptions go to the existing stream panel. No new UI sections or styles are added. Geographic navigation remains grouped by the database country.

| Missing editorial field | Behaviour |
| --- | --- |
| displayName | Existing database name and existing compact presentation |
| description | Existing required database description |
| cameraLabel | Database cameraLabel, then existing source-title fallback |
| locationDetail | Existing location presentation without editorial addition |
| streamDescription | Omit the optional stream paragraph |

PostgreSQL retains identities, relationships, functional catalogue fields, visibility/enabled states, source URLs, embed references, preview attribution and dynamic application state. The database description remains required by the existing API and is the legacy website fallback. Reviewed website prose is owned by JSON; do not synchronize it into seeds or the database. API responses are unchanged and continue exposing the database description/name.

Editorial files cannot create routes or change visibility. Missing entries are normal; a new backend observatory works without a frontend rebuild using fallback content. Backend errors remain 404/503, even if a matching editorial file exists. Existing `listed`/direct-route behaviour is outside this change.

## ALMA transfer

`alma.json` contains only the existing public name, database/catalogue description and camera label, plus the previously hardcoded detail location and stream explanation. Text was transferred without research, rewriting or factual verification. It is legacy editorial content, with no fabricated review date or sources. No other production editorial entries are introduced.

## Adding supplied content

1. Keep raw research dossiers separate. Manually review and edit selected findings into the approved fields.
2. Confirm the filename slug against a read-only inventory of all observatories, including unlisted records. Public catalogue results alone do not establish membership for unlisted records. This check is separate from ordinary builds; it does not run seeds/imports or introduce database access into validation.
3. Add the JSON file; preserve plain text and use valid JSON quoting. Do not insert HTML, scripts, streaming configuration or secrets.
4. From `frontend`, run `npm run validate:editorial`, `npm run test:editorial`, `npm run check` and the normal build against its configured backend.
5. Review existing page/card/map layouts with the final text, including narrow widths. Rebuild and deploy the frontend for editorial changes to take effect.

`npm run build` runs validation first. The runtime/build loader uses the same validation rules and reports the offending filename/field. Invalid supplied content blocks the build rather than silently publishing partial data. Text is rendered using Astro/React escaping and Leaflet `textContent`; the embedded catalogue uses its existing safe JSON serializer. Source URLs are validated but not fetched, so validation adds no network dependency.

## Verification and limits

`npm run test:editorial` covers partial/missing records, validation, references, preservation of core values and safe public projection. `npm run test:editorial-integration` builds and serves against an in-process mock backend and uses Playwright/installed Chrome for SSR and layout checks. It needs loopback networking and an existing Playwright installation (or the host bundle via `NODE_PATH`); it does not install dependencies or connect to PostgreSQL. Its build output is isolated under `frontend/test-results/editorial-build/`. Do not run it concurrently with another build because Astro's intermediate build state is shared.

The integration test exercises ALMA, fallback routes, shared homepage/favourites cards, metadata, map names, player selection, disabled autoplay, source links, failed optional enrichment, and 404/503. No account mutations or real provider calls are made. Screenshots are written under `frontend/test-results/editorial/`.

Automated validation cannot confirm research accuracy, source availability, inventory membership or ongoing correspondence between prose and a changing stream. Those remain human review responsibilities. This work does not fix unrelated test expectations or change authentication, favourites, caches, catalogue visibility or SSR deployment decisions.

Verification on 2026-11-27: editorial validation passed; frontend check reported zero errors/warnings/hints; all 17 focused editorial/catalogue/map-data/card-presentation tests passed. The mock-backed production build and browser integration passed, including no-JS layout checks at 320, 390, 768 and 1440 pixels. Before/after ALMA detail screenshots were visually inspected. The existing `test:ssr` fails both before and after this change at line 65 because it expects `24.00° S / 70.00° W` while the current template uses `·`. That unrelated test was left unchanged. No database-backed mutation tests, imports, seeds or migrations were run.

## Implementation file inventory

Created:

- `frontend/src/content/observatories/alma.json`
- `frontend/src/lib/editorial.ts`
- `frontend/src/lib/observatory-editorial.ts`
- `frontend/scripts/validate-editorial.mjs`
- `frontend/test/editorial.test.mjs`
- `frontend/test/editorial-integration.test.mjs`
- `docs/EDITORIAL_CONTENT.md`
- `docs/editorial-template.json`

Modified (preserving existing unrelated working-tree changes):

- `frontend/package.json`
- `frontend/src/lib/catalogue.ts`
- `frontend/src/lib/build-catalogue.ts`
- `frontend/src/lib/map-data.ts`
- `frontend/src/components/ObservatoryCard.astro`
- `frontend/src/components/LocationNavigation.astro`
- `frontend/src/components/ObservatoryMap.tsx`
- `frontend/src/pages/account.astro`
- `frontend/src/pages/observatories/[slug].astro`
- `docs/ACCOUNT_ARCHITECTURE.md`
- `docs/HOME_PAGE_ARCHITECTURE.md`
- `docs/OBSERVATORY_DETAIL_ARCHITECTURE.md`
- `docs/DECISIONS.md`

Generated build/browser evidence remains under ignored output directories, not editorial source files. No backend file was changed by this implementation.
