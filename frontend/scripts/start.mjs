// Validate before importing the built server (which begins listening on import).
process.env.NODE_ENV = 'production';
function origin(name) {
  try {
    const url = new URL(process.env[name] ?? '');
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) throw new Error();
    return url;
  } catch { throw new Error(`${name} must be an HTTP(S) origin without credentials, path, query or fragment`); }
}
if (origin('SITE_URL').protocol !== 'https:') throw new Error('Production requires HTTPS SITE_URL');
const backend = origin('BACKEND_URL');
if (backend.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(backend.hostname)) {
  throw new Error('Production BACKEND_URL requires HTTPS except on loopback');
}
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('Production requires TLS certificate verification');
process.env.HOST ??= '127.0.0.1';
await import('../dist/server/entry.mjs');
