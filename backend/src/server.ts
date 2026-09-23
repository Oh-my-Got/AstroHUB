import { createServer } from 'node:http';

const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? '3001');
const frontendOrigin = process.env.FRONTEND_ORIGIN;
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
if (!frontendOrigin || new URL(frontendOrigin).origin !== frontendOrigin) {
  throw new Error('FRONTEND_ORIGIN must be an HTTP origin without a trailing slash');
}

const server = createServer((request, response) => {
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Vary', 'Origin');
  if (request.headers.origin === frontendOrigin) {
    response.setHeader('Access-Control-Allow-Origin', frontendOrigin);
  }

  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
  if (pathname !== '/health') {
    response.writeHead(404);
    response.end(JSON.stringify({ error: 'Not found' }));
    return;
  }
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' });
    response.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }
  response.writeHead(200);
  response.end(JSON.stringify({ status: 'ok' }));
});

server.listen(port, host, () => {
  console.log('Observatory Live backend listening on http://' + host + ':' + port);
});
