# V0.12 — Real catalogue population

Status: COMPLETE. Revised list approved by the user; imported 2026-10-13, final browser verification completed 2026-10-14.

## Selection policy

- Prioritize geographical spread and northern-hemisphere coverage; include Australia.
- Keep multiple sites in one country only with substantial separation. As a working editorial rule, prefer at least 1,000 km rather than neighbouring telescope sites; this is a selection aid, not an application restriction.
- Prefer an established continuous stream when geography is comparable. Operator statements and current API status are evidence; a single check cannot establish uninterrupted uptime.
- A webcam page, periodic still images, a time-lapse and a continuous video stream are distinguished. Never label all camera links as live video.

## Revised selection

12 observatories in 10 countries; 9 north / 3 south. Northernmost latitude rises from 30.67 N to 62.25 N. Only the United States and Spain repeat: CFHT–McDonald approximately 5267 km; Teide–Calar Alto approximately 1637 km (great-circle distance calculated from the listed coordinates).

| Observatory | Country | Latitude, longitude | Source access | Coordinate evidence |
| --- | --- | --- | --- | --- |
| [Hankasalmi Observatory](https://murtoinen.jklsirius.fi/) | Finland | 62.25447, 26.5997 | [Hankasalmi all-sky camera](https://murtoinen.jklsirius.fi/) | [Reference](https://www.oato.inaf.it/blazars/webt/hankasalmi-observatory-finland-amateur/?print=print) |
| [Mont-Megantic Observatory](https://www.cieletoilemontmegantic.org/mesures) | Canada | 45.455, -71.1533 | [Mont-Megantic nearby all-sky camera](https://www.cieletoilemontmegantic.org/mesures) | [Reference](https://www.astrolab.qc.ca/wp-content/uploads/2020/04/OMM.pdf) |
| [Pic du Midi Observatory](https://picdumidi.obs-mip.fr/) | France | 42.93643, 0.14265 | [Pic du Midi webcams and all-sky camera](https://picdumidi.obs-mip.fr/webcams-2/) | [Reference](https://regina.cnes.fr/en/taxonomy/term/18) |
| [Calar Alto Observatory](https://www.caha.es/) | Spain | 37.2236, -2.5461 | [Calar Alto public external webcams](https://www.caha.es/webcams/external-webcams) | [Reference](https://carmenes.caha.es/ext/conferences/201902_granada/20190220_caballero.pdf) |
| [Indian Astronomical Observatory, Hanle](https://www.iiap.res.in/centers/iao/) | India | 32.7794, 78.9642 | [Hanle all-sky camera and site conditions](https://www.iiap.res.in/centers/iao/mets/) | [Reference](https://www.iiap.res.in/centers/iao/) |
| [McDonald Observatory](https://lco.global/observatory/sites/mcdonald/) | United States | 30.67, -104.02 | [McDonald Observatory all-sky and site cameras](https://lco.global/camera/elp/) | [Reference](https://lco.global/observatory/sites/) |
| [Teide Observatory](https://www.iac.es/en/observatorios-de-canarias/teide-observatory) | Spain | 28.3011, -16.5106 | [Teide all-sky and site cameras](https://lco.global/camera/tfn/) | [Reference](https://iac.es/es/observatorios-de-canarias/observatorio-del-teide) |
| [Ishigakijima Astronomical Observatory](https://murikabushi.jp/) | Japan | 24.3731, 124.1392 | [Ishigakijima official sky camera (beta)](https://murikabushi.jp/?page_id=24) | [Reference](https://www.miz.nao.ac.jp/content/facility/ishigakijima-astronomical-observatory.html) |
| [Canada-France-Hawaii Telescope](https://www.cfht.hawaii.edu/en/) | United States | 19.8261, -155.4708 | [CFHT-Asahi StarCam](https://www.youtube.com/watch?v=Q3UhCgsWDw8); [CFHT StarCam information and current link](https://www.cfht.hawaii.edu/en/gallery/starcam.php) | [Reference](https://www.cfht.hawaii.edu/Instruments/Imaging/MegaPrime/fitsheaders.html) |
| [La Silla Observatory](https://www.eso.org/public/teles-instr/lasilla/) | Chile | -29.25, -70.7333 | [La Silla night camera](https://www.eso.org/public/outreach/webcams/#lasilla); [Danish 1.54-metre telescope all-sky camera](https://allsky-dk154.asu.cas.cz/) | [Reference](https://www.hq.eso.org/sci/facilities/lasilla/site/aboutls.html) |
| [Siding Spring Observatory](https://lco.global/observatory/sites/siding-spring/) | Australia | -31.2733, 149.071 | [Siding Spring Observatory all-sky and site cameras](https://lco.global/camera/coj/) | [Reference](https://lco.global/observatory/sites/) |
| [SAAO Sutherland Observatory](https://www.saao.ac.za/astronomers/sutherland/) | South Africa | -32.3794, 20.8107 | [Sutherland telescope cameras](https://www.saao.ac.za/explore/media/saao-live/) | [Reference](https://www.saao.ac.za/astronomers/sutherland/) |

## Changes from the first proposal

- Keep CFHT as the sole Hawaiian site; remove nearby Subaru and Haleakala. CFHT explicitly describes 24/7 StarCam service, subject to outages, and its YouTube API status was `live`, `embeddable: true` on 2026-10-13 at 15:01 UTC.
- Keep La Silla as the Chilean representative, with an ESO night camera and a separate ASU all-sky source. Remove Paranal, ALMA and Cerro Tololo from the proposed final selection. Continuous-video uptime for these Chilean candidates has not been established; this choice reduces clustering and retains the existing La Silla record.
- Keep Teide; remove nearby Roque de los Muchachos. Add Calar Alto on mainland Spain, approximately 1,600 km away.
- Keep Siding Spring (Australia), Sutherland (South Africa) and McDonald (Texas).
- Add Hankasalmi (Finland), Pic du Midi (France), Mont-Megantic (Canada), Hanle (India) and Ishigakijima (Japan), plus Calar Alto above.

## Stream evidence and limitations

- CFHT: [official StarCam page](https://www.cfht.hawaii.edu/en/gallery/starcam.php) identifies YouTube ID `Q3UhCgsWDw8` and 24/7 operation. Preserve explicit activation and native controls; no autoplay or media copies. Publisher disclaims guaranteed uptime.
- Ishigakijima: [official beta camera page](https://murikabushi.jp/?page_id=24) embeds `bqEatjpSwic`. API check at 15:01 UTC returned `offline` (not live), `embeddable: true`. Keep the stable official camera page as an external source; do not seed this video as a continuous broadcast.
- Hankasalmi, Pic du Midi, Mont-Megantic, Hanle, Calar Alto and LCO sources provide public camera/sky-monitoring pages. Their availability is not evidence of an uninterrupted video stream. Hanle page was fetched directly after search-tool timeouts; its HTML links an all-sky image and a separate time-lapse page.
- No still images, thumbnails or video files are downloaded, cached or hotlinked. Original summaries only. Provider names and source URLs retain attribution. CFHT still-image GFDL provisions remain separate from the YouTube embed; no still-image reuse is proposed.
- Exact coordinate provenance/precision notes live alongside each backend import entry. The application continues to read catalogue data from PostgreSQL.

## Existing records and retirement

The database holds 12 listed observatories plus the historical Paranal row. `Observatory.listed` defaults to true; the approved import sets only Paranal to false. Public catalogue API, static grid/map and sitemap use listed rows. Direct detail and existing favorites retain access to Paranal, preserving its ID and relationships. No records were deleted. This is curation, not an access-control restriction.

## Coordinate correction

La Silla was corrected from the historical development values `-29.2667, -70.7` to ESO's `-29.25, -70.7333`. The import updates only rows still matching both old values; intervening editorial changes are preserved. Repeated imports make no further correction.

## Import procedure

From repository root:

```powershell
npm --prefix backend run db:catalogue
# Apply the approved catalogue:
npm --prefix backend run db:catalogue -- --apply
npm --prefix backend run db:catalogue
npm --prefix frontend run build
```

Default mode is read-only. Apply runs the whole import in one transaction, inserts missing slugs/source URLs, preserves editorial changes and disabled feeds, and performs only the two approved adjustments described above. `npm --prefix backend run db:seed` now applies this same full catalogue for repeatable setup. Run `db:migrate` and `db:generate` before first import. No secret values are printed.

Homepage/map data is built from the catalogue API; restart the production frontend after rebuilding. Runtime detail pages read current PostgreSQL rows. Provider status is optional and must not block core rendering.


## Verification results

- Backend build and frontend production build passed. Static dataset matches all 12 listed database slugs.
- Three catalogue tests passed, including duplicate/invalid input rejection, repeat import, preserved edits, disabled feeds and favorites, empty feeds, atomic rollback, retirement visibility and guarded coordinate correction.
- Backend favorites regression passed.
- Initial import: 11 observatories and 12 feeds created; La Silla preserved; one retirement and one coordinate correction. Second full seed: zero creates, zero drift, zero retirements/corrections.
- `frontend/scripts/verify-catalogue.mjs` passed in headless Chrome on 2026-10-14: all 12 API/static cards/map destinations, all 12 no-JS detail/source pages, retained Paranal detail, map hydration, 320/1280 layouts, optional-service failures and no preactivation media requests. Run with the existing Playwright runtime on NODE_PATH and local backend/frontend running; CATALOGUE_TEST_URL/BACKEND_URL override defaults.
- Screenshots inspected: `frontend/test-results/v012-map.png` and `v012-gallery-320.png`; additional wide gallery and CFHT detail captures in the same ignored folder.
- Mont-Megantic's original site failed local TLS validation. Replaced it with the accessible official Dark Sky Reserve page https://www.cieletoilemontmegantic.org/mesures, which describes and displays the all-sky camera near the observatory. HTTP 200 and page content verified; no TLS bypass or media download. It is an external camera page, not a promised continuous video stream.
- Coordinates and other source pages were checked during curation (2026-10-13). CFHT/YouTube live status is time-dependent; runtime cache, not seed data, controls its current label. No provider uptime guarantee is claimed.
