# V0.2 development seed

Two observatories are used to verify the database/API/page flow. This is not a final catalogue
or a decision about supported feed providers. V0.4 also seeds known external source links;
no player, media request, status polling or live-provider integration is added.

- Paranal: [ESO site information](https://www.hq.eso.org/sci/facilities/paranal/astroclimate/site.html).
  Approximate site coordinates: 24 degrees 40 minutes south, 70 degrees 25 minutes west.
- La Silla: [ESO observatory overview](https://www.eso.org/public/teles-instr/lasilla/).
  Approximate coordinates (29 degrees 16 minutes south, 70 degrees 42 minutes west):
  [ESO annual report 1964](https://eso.org/public/archives/annualreports/pdf/ar_1964.pdf).

Descriptions are short original summaries. Coordinates are site-level approximations.
The seed inserts missing slugs in one transaction and preserves existing records and IDs.
Rerunning it does not delete data or overwrite manual edits.

## V0.4 known sources

- Paranal webcam views: [ESO webcams](https://www.eso.org/public/outreach/webcams/#paranal).
- La Silla night camera: [ESO webcams](https://www.eso.org/public/outreach/webcams/#lasilla).
- Danish 1.54-metre all-sky camera: [operator source page](https://allsky-dk154.asu.cas.cz/),
  linked from the [ESO webcam directory](https://www.eso.org/public/outreach/webcams/).

These are external source pages, so their type is external even when the provider page
contains images or video. Current availability is unknown; a known link is not evidence
of online status. Image/video types are covered by controlled fixtures in V0.4 tests.
The feed seed inserts missing (observatory_id, source_url) pairs and preserves edits,
including disabled sources. It neither deletes sources nor overwrites existing fields.

## V0.12 approved catalogue

The [12-site catalogue and provenance](V0_12_CATALOGUE.md) supersedes the historical development seed above. `db:seed` applies the approved full catalogue; `db:catalogue` previews without writes and `db:catalogue -- --apply` applies it. Both apply paths preserve IDs, editorial changes and disabled sources, retire only Paranal from listing, and conditionally correct the historical La Silla coordinates. Apply migrations before import and rebuild/restart the frontend afterward.
