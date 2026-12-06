// npm start is always production, including when a local .env says otherwise.
process.env.NODE_ENV = 'production';
try {
  const origin = new URL(process.env.FRONTEND_ORIGIN ?? '');
  if (origin.protocol !== 'https:' || origin.origin !== process.env.FRONTEND_ORIGIN) throw new Error();
} catch { throw new Error('Production authentication requires HTTPS FRONTEND_ORIGIN without credentials, path, query, fragment or trailing slash'); }
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
  throw new Error('Production requires TLS certificate verification');
}
await import('../dist/server.js');
