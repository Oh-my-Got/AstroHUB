CREATE TABLE "conditions_cache" (
  "observatory_id" INTEGER PRIMARY KEY REFERENCES "observatories"("id") ON DELETE CASCADE,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL,
  "data" JSONB,
  "fetched_at" TIMESTAMPTZ(3),
  "expires_at" TIMESTAMPTZ(3),
  "retry_at" TIMESTAMPTZ(3),
  "failures" INTEGER NOT NULL DEFAULT 0 CHECK ("failures" BETWEEN 0 AND 4)
);
