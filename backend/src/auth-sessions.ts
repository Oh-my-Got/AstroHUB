import { database } from './database.ts';
import type { Prisma } from './generated/prisma/client.ts';
import { randomToken, tokenHash, validToken } from './auth-crypto.ts';
import { SESSION_TTL_MS, ROTATION_INTERVAL_MS, ROTATION_GRACE_MS, RECENT_AUTH_MS } from './auth-config.ts';
export type AuthTransaction = Prisma.TransactionClient;
export class AuthError extends Error {
  status: number; code: string; constructor(status: number, code: string) { super(code); this.status=status; this.code=code; }
}
export async function createSession(tx: AuthTransaction, userId: number, pendingFavoriteId: number | null = null, now = new Date(), authenticatedAt = now) {
  const token = randomToken();
  const lineage = await tx.sessionLineage.create({data: {
    userId, expiresAt: new Date(now.getTime() + SESSION_TTL_MS), authenticatedAt, pendingFavoriteId,
    tokens: { create: { tokenHash: tokenHash(token), createdAt: now } },
  }});
  return { token, expiresAt: lineage.expiresAt };
}
// A lock on the lineage serializes reads/rotations/revocations and sensitive writes.
export async function lockedSession(tx: AuthTransaction, token: string | undefined, now = new Date(), allowExpired = false) {
  if (!validToken(token)) return null;
  const row = await tx.sessionToken.findUnique({where: {tokenHash: tokenHash(token)}});
  if (!row) return null;
  await tx.$queryRaw`SELECT id FROM session_lineages WHERE id = ${row.lineageId} FOR UPDATE`;
  const current = await tx.sessionToken.findUnique({where: {tokenHash: row.tokenHash}});
  const lineage = await tx.sessionLineage.findUnique({where:{id:row.lineageId},include:{user:true}});
  if (!current || !lineage || (!allowExpired && (lineage.revokedAt || lineage.expiresAt <= now || (current.retiredAt && (!current.validUntil || current.validUntil <= now))))) return null;
  return { current, lineage, user: lineage.user };
}
export type Session = NonNullable<Awaited<ReturnType<typeof lockedSession>>>;
export async function rotateSession(tx: AuthTransaction, session: Session, now = new Date(), sensitive = false) {
  const token = randomToken();
  if (sensitive) {
    await tx.sessionToken.updateMany({where:{lineageId:session.lineage.id},data:{retiredAt:now,validUntil:now}});
  } else {
    await tx.sessionToken.update({where:{tokenHash:session.current.tokenHash},data:{retiredAt:now,validUntil:new Date(now.getTime()+ROTATION_GRACE_MS)}});
  }
  await tx.sessionToken.create({data:{tokenHash:tokenHash(token),lineageId:session.lineage.id,createdAt:now}});
  return {token, expiresAt:session.lineage.expiresAt};
}
export async function readSession(token: string | undefined, now = new Date()) {
  return database.$transaction(async tx => {
    const session = await lockedSession(tx, token, now);
    if (!session) return null;
    const replacement = !session.current.retiredAt && now.getTime()-session.current.createdAt.getTime() >= ROTATION_INTERVAL_MS
      ? await rotateSession(tx, session, now) : null;
    return { user: { id:session.user.id, email:session.user.email, hasPassword:!!session.user.passwordHash, hasGoogle:!!session.user.googleSub },
      recent:now.getTime()-session.lineage.authenticatedAt.getTime() <= RECENT_AUTH_MS,
      pendingFavoriteId:session.lineage.pendingFavoriteId, replacement };
  });
}
export async function revokeSession(token: string | undefined) {
  await database.$transaction(async tx => {
    const session = await lockedSession(tx, token, new Date(), true);
    if (session && !session.lineage.revokedAt) await tx.sessionLineage.update({where:{id:session.lineage.id},data:{revokedAt:new Date()}});
  });
}
export function requireRecent(session: Session, now = new Date()) {
  if (now.getTime()-session.lineage.authenticatedAt.getTime() > RECENT_AUTH_MS) throw new AuthError(403,'recent_auth_required');
}
