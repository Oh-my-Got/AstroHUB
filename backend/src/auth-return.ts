/** Values retained in server-side auth flows; never accept a caller-provided URL. */
export interface AuthReturnContext {
  returnTo: string;
  pendingFavorite: { observatoryId: number; desired: 'add' } | null;
}

const fixedTargets = new Set([
  '/account', '/account#account', '/account#favorites',
  '/account/', '/account/#account', '/account/#favorites',
  '/', '/#home', '/#explore', '/#observatories',
]);

export function safeReturnTarget(value: unknown): string {
  if (typeof value !== 'string') return '/account/';
  if (value.length>2048 || !value.startsWith('/') || value.startsWith('//') || /[\\\x00-\x20]/.test(value)) return '/account/';
  const url=new URL(value,'https://local.invalid');
  if(url.pathname!==value.split(/[?#]/,1)[0])return '/account/';
  const target=url.pathname+url.hash;
  if(fixedTargets.has(target))return (url.pathname==='/account'?'/account/':url.pathname)+url.search+url.hash;
  const match = /^\/observatories\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(url.pathname);
  return match && match[1].length <= 100 ? '/observatories/'+match[1]+'/'+url.search+url.hash : '/account/';
}

/** This expresses intent only. A later authenticated operation must check the DB. */
export function authReturnContext(returnTo: unknown, observatoryId: unknown): AuthReturnContext {
  const raw = typeof observatoryId === 'string' ? observatoryId : '';
  const id = /^[1-9][0-9]{0,9}$/.test(raw) ? Number(raw) : NaN;
  return {
    returnTo: safeReturnTarget(returnTo),
    pendingFavorite: Number.isInteger(id) && id <= 2147483647
      ? { observatoryId: id, desired: 'add' } : null,
  };
}
