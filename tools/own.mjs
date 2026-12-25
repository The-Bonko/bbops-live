// A small server of its own for a test: this folder, on a free port that the system picks. So a test never reads the
// files of another checkout, and never shares a port with another test that runs.
//
//   const { base, close } = await serve();      base is http://127.0.0.1:<port>
//   const BASE = await ownBase();                BASE if it is set, else such a server
//   serve(ROOT, { '/sw.js': text })              … that answers these paths with this text instead of the file

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.onnx': 'application/octet-stream' };

export function serve(root = ROOT, swap = {}) {
  root = resolve(root); // ("C:/a/b" and "C:\a\b" are the same folder: what is asked for is compared with it below)
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(root, path));
    if (!file.startsWith(root) || file.slice(root.length).split(sep).some((p) => p.startsWith('.') && p.length > 1)) { res.writeHead(404); return res.end(); }
    try {
      const body = path in swap ? Buffer.from(swap[path]) : await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': body.length });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ base: 'http://127.0.0.1:' + server.address().port, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }), unref: () => server.unref() })));
}

// Where a test reads its files: BASE when it is set, else a server of its own that does not keep the test running
// when it is done. So a test needs no server on port 8000.   const BASE = await ownBase();
export async function ownBase(path = '') {
  if (process.env.BASE) return process.env.BASE;
  const s = await serve(); s.unref(); return s.base + path;
}

// node tools/own.mjs [folder]: serve until stopped, and say where.
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) console.log((await serve(process.argv[2] ? normalize(process.argv[2]) : ROOT)).base);
