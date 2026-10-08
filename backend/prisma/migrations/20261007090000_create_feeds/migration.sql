CREATE TYPE "FeedType" AS ENUM ('video', 'image', 'external');
CREATE TABLE "feeds" (
  "id" SERIAL PRIMARY KEY,
  "observatory_id" INTEGER NOT NULL REFERENCES "observatories"("id") ON DELETE CASCADE,
  "title" VARCHAR(200) NOT NULL,
  "provider" VARCHAR(100) NOT NULL,
  "type" "FeedType" NOT NULL,
  "source_url" TEXT NOT NULL,
  "embed_ref" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "feeds_title_not_empty" CHECK (length(trim("title")) > 0),
  CONSTRAINT "feeds_provider_not_empty" CHECK (length(trim("provider")) > 0),
  CONSTRAINT "feeds_source_url_http" CHECK ("source_url" ~ '^https?://[^/[:space:]]+')
);
CREATE UNIQUE INDEX "feeds_observatory_id_source_url_key" ON "feeds"("observatory_id", "source_url");
