# V0.2 development seed

Two observatories are used to verify the database/API/page flow. This is not a final catalogue
or a decision about supported feed providers. No feeds or media are seeded.

- Paranal: [ESO site information](https://www.hq.eso.org/sci/facilities/paranal/astroclimate/site.html).
  Approximate site coordinates: 24 degrees 40 minutes south, 70 degrees 25 minutes west.
- La Silla: [ESO observatory overview](https://www.eso.org/public/teles-instr/lasilla/).
  Approximate coordinates (29 degrees 16 minutes south, 70 degrees 42 minutes west):
  [ESO annual report 1964](https://eso.org/public/archives/annualreports/pdf/ar_1964.pdf).

Descriptions are short original summaries. Coordinates are site-level approximations.
The seed inserts missing slugs in one transaction and preserves existing records and IDs.
Rerunning it does not delete data or overwrite manual edits.
