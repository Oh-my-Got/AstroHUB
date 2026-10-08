import type { APIRoute } from 'astro';
import { getBuildCatalogue } from '../lib/build-catalogue';

const escapeXml = (value: string) => value.replace(/[<>&"']/g, character => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
}[character]!));

export const GET: APIRoute = async ({ site }) => {
  // Without a selected public domain, do not publish invented absolute URLs.
  const observatories = site ? await getBuildCatalogue() : [];
  const paths = site ? ['/',
    ...observatories.map(observatory => `/observatories/${observatory.slug}/`)] : [];
  const entries = paths.map(path => '<url><loc>' +
    escapeXml(new URL(path, site!).href) + '</loc></url>').join('\n');
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries + '\n</urlset>\n', {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
