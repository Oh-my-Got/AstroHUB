-- Initial Prisma migration with database-level domain constraints.
CREATE TABLE "observatories" (
  "id" SERIAL NOT NULL,
  "slug" VARCHAR(100) NOT NULL,
  "name" VARCHAR(200) NOT NULL,
  "country" VARCHAR(100) NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "description" TEXT NOT NULL,
  "official_url" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "observatories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "observatories_slug_format" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT "observatories_latitude_range" CHECK ("latitude" BETWEEN -90 AND 90),
  CONSTRAINT "observatories_longitude_range" CHECK ("longitude" BETWEEN -180 AND 180),
  CONSTRAINT "observatories_official_url_http" CHECK ("official_url" ~ '^https?://[^/[:space:]]+'),
  CONSTRAINT "observatories_name_not_empty" CHECK (length(trim("name")) > 0),
  CONSTRAINT "observatories_country_not_empty" CHECK (length(trim("country")) > 0),
  CONSTRAINT "observatories_description_not_empty" CHECK (length(trim("description")) > 0)
);
CREATE UNIQUE INDEX "observatories_slug_key" ON "observatories"("slug");
