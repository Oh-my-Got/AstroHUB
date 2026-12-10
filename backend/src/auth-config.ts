// Sessions expire after 90 days and rotate after 7 days. Sensitive actions require authentication within 10 minutes.
export const SESSION_TTL_MS = 90 * 24 * 60 * 60_000;
export const ROTATION_INTERVAL_MS = 7 * 24 * 60 * 60_000;
export const RECENT_AUTH_MS = 10 * 60_000;
export const ROTATION_GRACE_MS = 30_000;
export const FLOW_TTL_MS = 10 * 60_000;
