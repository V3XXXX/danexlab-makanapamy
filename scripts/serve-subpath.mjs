// Serves the production build from a GitHub Pages-style repository subpath:
//   http://127.0.0.1:4173/danexlab-makanapamy/
// Used by E2E tests, screenshot capture and Lighthouse so the relative `base: './'` build,
// hash routing, service worker scope and manifest are exercised exactly as they will be hosted.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(root, 'dist');
export const SUBPATH = '/danexlab-makanapamy/';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

async function resolveFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const relative = decoded.replace(/^\/+/, '');
  const target = path.resolve(DIST, relative);
  // Never serve outside dist/.
  if (target !== DIST && !target.startsWith(DIST + path.sep)) return null;
  try {
    const info = await stat(target);
    if (info.isFile()) return target;
    if (info.isDirectory()) {
      const index = path.join(target, 'index.html');
      const indexInfo = await stat(index).catch(() => null);
      if (indexInfo?.isFile()) return index;
    }
  } catch {
    // fall through
  }
  return null;
}

/**
 * Start the static subpath server.
 * @param {{ port?: number, host?: string, base?: string }} [options]
 */
export async function startSubpathServer(options = {}) {
  const { port = 4173, host = '127.0.0.1', base = SUBPATH } = options;

  const server = createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    let url;
    try {
      url = new URL(req.url ?? '/', `http://${req.headers.host ?? host}`);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (url.pathname === '/' || url.pathname === base.replace(/\/$/, '')) {
      res.writeHead(302, { Location: base });
      res.end();
      return;
    }

    if (!url.pathname.startsWith(base)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Not found. This build is served under ${base}`);
      return;
    }

    const relative = url.pathname.slice(base.length) || 'index.html';
    let file = await resolveFile(relative);
    if (!file && !path.extname(relative)) file = await resolveFile('index.html');

    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(file).toLowerCase();
    const body = await readFile(file);
    const fileName = path.basename(file);
    const noCache = ext === '.html' || fileName === 'sw.js' || fileName === 'theme-init.js';
    const headers = {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    };
    res.writeHead(200, headers);
    res.end(method === 'HEAD' ? undefined : body);
  });

  await new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    server.once('error', onError);
    server.listen(port, host, () => {
      server.off('error', onError);
      resolve();
    });
  });

  const address = server.address();
  const actualPort = typeof address === 'object' && address ? address.port : port;
  const origin = `http://${host}:${actualPort}`;
  const url = `${origin}${base}`;

  return {
    server,
    port: actualPort,
    origin,
    base,
    url,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections?.();
      }),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const portArgIndex = process.argv.indexOf('--port');
  const port = Number(portArgIndex >= 0 ? process.argv[portArgIndex + 1] : process.env.PORT || 4173);
  try {
    await stat(path.join(DIST, 'index.html'));
  } catch {
    console.error('dist/index.html is missing. Run "npm run build" before serving the subpath preview.');
    process.exit(1);
  }
  try {
    const { url, close } = await startSubpathServer({ port });
    console.log(`MakanApaMY subpath preview: ${url}`);
    console.log('Press Ctrl+C to stop.');
    const shutdown = () => {
      void close().finally(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Pass --port <number> or set PORT.`);
      process.exit(1);
    }
    throw error;
  }
}
