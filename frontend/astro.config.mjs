import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'astro/config';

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
  output: 'static',
  site,
  trailingSlash: 'always',
  server: { host: '127.0.0.1', port: 4321 },
});
