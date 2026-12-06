import { startSessionCleanup } from './session-cleanup.ts';
import {detailStreams,readStreamCache,startStreamRefresh} from './streams.ts';
import { handleAuth } from './auth-http.ts';
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import { database } from './database.ts';
import { listObservatories, findObservatory } from './observatories.ts';
import { conditionsService, readConditionsCache, findConditionsSite } from './conditions.ts';
import { createRefreshCycle, startConditionsRefresh } from './conditions-refresh.ts';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '3001');
const frontendOrigin = process.env.FRONTEND_ORIGIN;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
if (!frontendOrigin || new URL(frontendOrigin).origin !== frontendOrigin) {
  throw new Error('FRONTEND_ORIGIN must be an HTTP origin without a trailing slash');
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status);
  response.end(JSON.stringify(body));
}

const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Vary', 'Origin');
  if (request.headers.origin === frontendOrigin) {
    response.setHeader('Access-Control-Allow-Origin', frontendOrigin);
  }

  let pathname: string;
  try {
    pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
  } catch {
    json(response, 400, { error: 'Invalid request' });
    return;
  }
  if (await handleAuth(request, response, pathname)) return;
  const streams = /^\/api\/observatories\/([a-z0-9]+(?:-[a-z0-9]+)*)\/streams$/.exec(pathname);
  const conditions = /^\/api\/observatories\/([^/]+)\/conditions$/.exec(pathname);
  const detail = /^\/api\/observatories\/([^/]+)$/.exec(pathname);
  const databaseHealth = pathname === '/health/database' && process.env.NODE_ENV !== 'production';
  const knownRoute = pathname === '/health' || databaseHealth ||
    pathname === '/api/catalogue/cache' || pathname === '/api/streams/cache' || streams || pathname === '/api/observatories' || pathname === '/api/conditions/cache' || conditions || detail;
  if (!knownRoute) {
    json(response, 404, { error: 'Not found' });
    return;
  }
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    json(response, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    if (pathname === '/health') {
      json(response, 200, { status: 'ok' });
    } else if (databaseHealth) {
      await database.$queryRaw`SELECT 1`;
      json(response, 200, { status: 'ok', database: 'ok' });
    } else if (pathname === '/api/catalogue/cache') {
      const [conditions,streams]=await Promise.allSettled([readConditionsCache(),readStreamCache()]);
      json(response,200,{conditions:conditions.status==='fulfilled'?conditions.value:null,streams:streams.status==='fulfilled'?streams.value:null});
    } else if (pathname === '/api/streams/cache') {
      json(response,200,await readStreamCache());
    } else if(streams) {
      const result=await detailStreams(streams[1]);
      json(response,result?200:404,result??{error:'Observatory not found'});
    } else if (pathname === '/api/conditions/cache') {
      json(response, 200, await readConditionsCache());
    } else if (conditions) {
      const slug = conditions[1];
      if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { json(response, 400, { error: 'Invalid observatory slug' }); return; }
      const site = await findConditionsSite(slug);
      if (!site) { json(response, 404, { error: 'Observatory not found' }); return; }
      json(response, 200, await conditionsService.get(site));
    } else if (pathname === '/api/observatories') {
      json(response, 200, await listObservatories());
    } else if (detail) {
      const slug = detail[1];
      if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        json(response, 400, { error: 'Invalid observatory slug' });
        return;
      }
      const observatory = await findObservatory(slug);
      if (!observatory) {
        json(response, 404, { error: 'Observatory not found' });
        return;
      }
      json(response, 200, observatory);
    }
  } catch {
    // Never return or log the raw Prisma error: it can contain connection details.
    console.error('Database request failed.');
    json(response, 503, { error: 'Database unavailable' });
  }
});

let stopSessions: (()=>Promise<void>)|undefined;
let stopStreams: (()=>Promise<void>)|undefined;
let stopRefresh: (() => Promise<void>) | undefined;
server.listen(port, host, () => {
  if (process.env.NODE_ENV !== 'test') stopSessions = startSessionCleanup();
  if(process.env.NODE_ENV!=='test'&&process.env.STREAM_REFRESH!=='disabled')stopStreams=startStreamRefresh();
  // Test instances stay deterministic and never call live providers.
  if (process.env.NODE_ENV !== 'test' && process.env.CONDITIONS_REFRESH !== 'disabled') {
    stopRefresh = startConditionsRefresh(createRefreshCycle(
      (after, take) => database.observatory.findMany({ where: { id: { gt: after } }, select: { id: true, latitude: true, longitude: true }, orderBy: { id: 'asc' }, take }),
      site => conditionsService.get(site),
    ));
  }
  console.log('Observatory Live backend listening on http://' + host + ':' + port);
});

function shutdown() {
  const closed = new Promise<void>(resolve => server.close(() => resolve()));
  void Promise.allSettled([stopSessions?.(), stopRefresh?.(), stopStreams?.(), closed]).then(() => database.$disconnect());
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
