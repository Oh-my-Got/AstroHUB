CREATE TABLE stream_cache (
 feed_id INTEGER PRIMARY KEY REFERENCES feeds(id) ON DELETE CASCADE,
 reference TEXT NOT NULL, data JSONB,
 checked_at TIMESTAMPTZ(3), expires_at TIMESTAMPTZ(3), retry_at TIMESTAMPTZ(3),
 failures INTEGER NOT NULL DEFAULT 0
);
