CREATE TABLE users (
 id SERIAL PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT, google_sub VARCHAR(255) UNIQUE,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMPTZ(3) NOT NULL,
 CONSTRAINT user_has_login CHECK (password_hash IS NOT NULL OR google_sub IS NOT NULL),
 CONSTRAINT normalized_email CHECK (email = lower(trim(email)))
);
CREATE TABLE session_lineages (
 id UUID PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TIMESTAMPTZ(3) NOT NULL,
 authenticated_at TIMESTAMPTZ(3) NOT NULL, revoked_at TIMESTAMPTZ(3), pending_favorite_id INTEGER
);
CREATE INDEX session_lineages_user_id_idx ON session_lineages(user_id);
CREATE INDEX session_lineages_expires_at_idx ON session_lineages(expires_at);
CREATE TABLE session_tokens (
 token_hash CHAR(64) PRIMARY KEY, lineage_id UUID NOT NULL REFERENCES session_lineages(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, retired_at TIMESTAMPTZ(3), valid_until TIMESTAMPTZ(3)
);
CREATE INDEX session_tokens_lineage_id_idx ON session_tokens(lineage_id);
CREATE TABLE auth_flows (
 state_hash CHAR(64) PRIMARY KEY, browser_hash CHAR(64) NOT NULL, intent TEXT NOT NULL,
 target_user_id INTEGER, target_lineage_id UUID, nonce TEXT NOT NULL, verifier TEXT NOT NULL,
 return_to TEXT NOT NULL, pending_favorite_id INTEGER,
 created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TIMESTAMPTZ(3) NOT NULL, consumed_at TIMESTAMPTZ(3),
 CONSTRAINT auth_flow_intent CHECK (intent IN ('login','link','reauth'))
);
CREATE INDEX auth_flows_expires_at_idx ON auth_flows(expires_at);

