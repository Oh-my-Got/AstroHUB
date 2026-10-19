CREATE TABLE favorites (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 observatory_id INTEGER NOT NULL REFERENCES observatories(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id, observatory_id)
);
CREATE INDEX favorites_observatory_id_idx ON favorites(observatory_id);
