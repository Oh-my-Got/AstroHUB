import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';

const envFile = new URL('.env', import.meta.url);
if (existsSync(envFile)) loadEnvFile(envFile);

const configuredSite = process.env.SITE_URL?.trim();
let site;
if (configuredSite) {
  try {
    const url = new URL(configuredSite);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) throw new Error();
    site = url.origin;
  } catch {
    throw new Error('SITE_URL must be an HTTP(S) origin without credentials, path, query or fragment.');
  }
}

export default defineConfig({
  integrations: [react()],
  output: 'static',
  adapter: node({ mode: 'standalone', bodySizeLimit: 16_384 }),
  // Patched Astro validates Host before constructing the URL used by its CSRF check.
  security: { allowedDomains: site ? [{
    hostname: new URL(site).hostname,
    protocol: new URL(site).protocol.slice(0, -1),
    port: new URL(site).port,
  }] : [{ hostname: '127.0.0.1', protocol: 'http' }, { hostname: 'localhost', protocol: 'http' }] },
  site,
  trailingSlash: 'always',
  server: { host: '127.0.0.1', port: 4321 },
});
