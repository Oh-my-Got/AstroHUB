import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import * as argon2 from 'argon2';
export const randomToken = () => randomBytes(32).toString('base64url');
export const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
export const validToken = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export function equalToken(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
// Documented case-insensitive email policy; no provider-specific transformations.
export function normalizeEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/.test(email) ? email : null;
}
export const validPassword = (value: string) => value.length >= 12 && Buffer.byteLength(value, 'utf8') <= 1024;
export const hashPassword = (value: string) => argon2.hash(value, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 });
let dummy: Promise<string> | undefined;
export async function verifyPassword(hash: string | null, password: string) {
  dummy ??= hashPassword(randomToken());
  const accepted = await argon2.verify(hash ?? await dummy, password);
  return hash !== null && accepted;
}
