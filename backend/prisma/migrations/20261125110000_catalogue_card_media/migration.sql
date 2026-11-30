BEGIN;

ALTER TABLE "observatories"
  ADD COLUMN "camera_label" TEXT,
  ADD COLUMN "preview" JSONB;

UPDATE "observatories"
SET "description" = 'Five kilometres up in the Chilean Andes, ALMA''s 66 radio dishes work together as one telescope. Just a year after the observatory officially opened in 2013, ALMA revealed dark gaps in the dust around a young star. The gaps may be trails carved by newborn planets as they circle the star.',
    "camera_label" = 'Observatory site webcam',
    "preview" = '{
      "src": "https://cdn.eso.org/images/screen/potw2540a.jpg",
      "alt": "ALMA radio dishes on the Chajnantor Plateau beneath the Licancabur volcano",
      "credit": "Y. Villalon/ESO",
      "sourceUrl": "https://www.eso.org/public/images/potw2540a/",
      "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"
    }'::jsonb
WHERE "slug" = 'alma';

COMMIT;
