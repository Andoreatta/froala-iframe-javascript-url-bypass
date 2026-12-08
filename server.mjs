import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 4190);
const files = new Map([
  ['/', 'poc.html'],
  ['/poc.html', 'poc.html'],
  ['/report.pdf', 'report.pdf'],
  ['/evidence/results.json', 'evidence/results.json'],
]);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
};
const rootPrefix = normalize(root) + sep;

const server = http.createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }

  const url = new URL(request.url, `http://${host}:${port}`);
  const relative = files.get(url.pathname);
  if (!relative) {
    response.writeHead(404).end('Not found');
    return;
  }

  const file = normalize(join(root, relative));
  if (!file.startsWith(rootPrefix)) {
    response.writeHead(400).end('Bad path');
    return;
  }

  try {
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

server.listen(port, host, () => {
  console.log(`Froala PoC: http://${host}:${port}/?dp=on`);
});
