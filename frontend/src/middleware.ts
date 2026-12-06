import {defineMiddleware} from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  // Static files still require HTTPS enforcement by the deployment's reverse proxy.
  if (!context.isPrerendered && process.env.NODE_ENV === 'production' &&
      (context.url.protocol !== 'https:' || context.url.origin !== context.site?.origin)) {
    return new Response('HTTPS site origin required', {status:400,headers:{'Cache-Control':'private, no-store'}});
  }
  return next();
});
