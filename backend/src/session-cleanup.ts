import { database } from './database.ts';
import { ROTATION_GRACE_MS } from './auth-config.ts';

// Keep every token in a live lineage: even retired cookies must still revoke it.
// Obsolete lineages survive one additional rotation grace period before cascading deletion.
export async function cleanupSessions(now = new Date()) {
  const cutoff = new Date(now.getTime() - ROTATION_GRACE_MS);
  return database.$executeRaw`
    WITH obsolete AS (
      SELECT id FROM session_lineages
      WHERE expires_at <= ${cutoff} OR revoked_at <= ${cutoff}
      ORDER BY expires_at, id
      LIMIT 100
      FOR UPDATE SKIP LOCKED
    )
    DELETE FROM session_lineages AS lineage USING obsolete
    WHERE lineage.id = obsolete.id`;
}

// Same in-process lifecycle as provider maintenance, independent of provider enablement.
export function startSessionCleanup(cleanup: () => Promise<unknown> = cleanupSessions) {
  let pending: Promise<void> | undefined;
  const tick = () => {
    if (pending) return;
    pending = Promise.resolve().then(cleanup)
      .then(() => {}, () => { console.error('Session cleanup unavailable.'); })
      .finally(() => { pending = undefined; });
  };
  tick();
  const timer = setInterval(tick, 15 * 60_000);
  timer.unref();
  return async () => { clearInterval(timer); await pending; };
}
