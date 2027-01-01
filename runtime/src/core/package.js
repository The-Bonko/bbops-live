// bbops live — a project with every file it uses, in one file: a .live.zip.
//
//   project.live.json   the project; every file it uses is named there as assets/<name>
//   assets/…            films, sound takes, pictures and fonts that were kept in a browser or given by address
//   manifest.json       { kind: 'bbops-live-package', version: 1, assets: [{ path, was, size }] }
//
// Unpacked into a folder next to a page, it plays as it is: the runtime reads assets/… beside the project file
// (rebase). A page can also be given the .live.zip itself (mount({ src: 'x.live.zip' })): its files then come out of it.
// Pictures and fonts chosen in the studio are inside the project already (data:), so they stay where they are.
//
//   assetsIn(value)            [the texts in it that name a file], each once
//   swap(value, map)           a copy with those texts changed (map: text → new text)
//   rebase(value, base)        assets/… made into addresses beside base
//   zip([{ name, blob, pack }]) a Blob of a .zip (stored as it is; the project text, and an entry with pack: true, packed smaller)
//   unzip(blob)                Map(name → Blob)
//   readPackage(blob)          { project, files: Map(path → Blob), manifest }

export const PACKAGE = 'bbops-live-package', ASSETS = 'assets/', PROJECT_FILE = 'project.live.json';

// A text that names a file: one kept in this browser, one of a package, or an address that ends in a kind of file.
const KINDS = 'png|jpe?g|webp|gif|avif|bmp|svg|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|oga|m4a|aac|flac|opus|woff2?|ttf|otf|json|lottie';
const ADDRESS = new RegExp(`^(https?://|/|\\./|\\.\\./)?[^\\s"'<>]*\\.(${KINDS})([?#][^\\s]*)?$`, 'i');
export const isAsset = (s) => typeof s === 'string' && s.length < 2048 && (s.startsWith('local:') || s.startsWith(ASSETS) || (!s.startsWith('data:') && !s.includes('\n') && ADDRESS.test(s) && /[/.]/.test(s)));

function walk(value, visit) {
  if (typeof value === 'string') return visit(value);
  if (Array.isArray(value)) return value.map((v) => walk(v, visit));
  if (value && typeof value === 'object') { const out = {}; for (const [k, v] of Object.entries(value)) out[k] = walk(v, visit); return out; }
  return value;
}
export function assetsIn(value) { const seen = new Set(); walk(value, (s) => { if (isAsset(s)) seen.add(s); return s; }); return [...seen]; }
export const swap = (value, map) => walk(value, (s) => (map.has(s) ? map.get(s) : s));
export const rebase = (value, base) => walk(value, (s) => (s.startsWith(ASSETS) ? new URL(s, base).href : s));

// The kind of a file by its name, for what it becomes when it is opened.
export const kindOf = (name) => {
  const x = /\.(\w+)(?:[?#].*)?$/.exec(name)?.[1].toLowerCase() || '';
  if (/^(mp4|webm|mov|m4v|ogv)$/.test(x)) return 'video';
  if (/^(mp3|wav|ogg|oga|m4a|aac|flac|opus)$/.test(x)) return 'audio';
  if (/^(woff2?|ttf|otf)$/.test(x)) return 'font';
  if (x === 'bbmesh') return 'mesh'; // (the mesh of a frozen node, graph/freeze.js)
  if (/^(json|lottie)$/.test(x)) return 'lottie';
  return 'image';
};
export const typeOf = (name) => ({ mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
  m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/opus', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', json: 'application/json', lottie: 'application/zip',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml' })[/\.(\w+)$/.exec(name)?.[1].toLowerCase()] || 'application/octet-stream';

// ------------------------------------------------------------------ zip
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
async function crcOf(blob) {
  let c = 0xffffffff;
  const reader = blob.stream().getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; for (let i = 0; i < value.length; i++) c = TABLE[(c ^ value[i]) & 0xff] ^ (c >>> 8); }
  return (c ^ 0xffffffff) >>> 0;
}
const packed = async (blob) => new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob();
const unpacked = async (blob) => new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();

export async function zip(entries) {
  const parts = [], central = [], words = new TextEncoder();
  let at = 0;
  const stamp = (() => { const d = new Date(); return [((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff]; })();
  for (const { name, blob, pack } of entries) {
    const title = words.encode(name), crc = await crcOf(blob), small = (pack ?? /\.json$/i.test(name)) && blob.size > 1024;
    const data = small ? await packed(blob) : blob, how = small ? 8 : 0;
    if (at + data.size > 0xfffffff0) throw new Error('a package of more than 4 GB cannot be made');
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true); head.setUint16(8, how, true);
    head.setUint16(10, stamp[0], true); head.setUint16(12, stamp[1], true); head.setUint32(14, crc, true);
    head.setUint32(18, data.size, true); head.setUint32(22, blob.size, true); head.setUint16(26, title.length, true);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true); dir.setUint16(4, 20, true); dir.setUint16(6, 20, true); dir.setUint16(8, 0x0800, true); dir.setUint16(10, how, true);
    dir.setUint16(12, stamp[0], true); dir.setUint16(14, stamp[1], true); dir.setUint32(16, crc, true); dir.setUint32(20, data.size, true); dir.setUint32(24, blob.size, true);
    dir.setUint16(28, title.length, true); dir.setUint32(42, at, true);
    parts.push(head, title, data); central.push(dir, title);
    at += 30 + title.length + data.size;
  }
  const size = central.reduce((n, p) => n + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

export async function unzip(blob) {
  const tail = new Uint8Array(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer()), td = new DataView(tail.buffer);
  let end = tail.length - 22;
  while (end >= 0 && td.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('this is not a zip file');
  const count = td.getUint16(end + 10, true), size = td.getUint32(end + 12, true), from = td.getUint32(end + 16, true);
  const dir = new DataView(await blob.slice(from, from + size).arrayBuffer()), text = new TextDecoder(), out = new Map();
  for (let i = 0, at = 0; i < count; i++) {
    if (dir.getUint32(at, true) !== 0x02014b50) throw new Error('this zip file is damaged');
    const how = dir.getUint16(at + 10, true), packedSize = dir.getUint32(at + 20, true), long = dir.getUint16(at + 28, true), more = dir.getUint16(at + 30, true) + dir.getUint16(at + 32, true), head = dir.getUint32(at + 42, true);
    const name = text.decode(new Uint8Array(dir.buffer, at + 46, long));
    at += 46 + long + more;
    if (name.endsWith('/')) continue;
    const local = new DataView(await blob.slice(head, head + 30).arrayBuffer()), start = head + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    const data = blob.slice(start, start + packedSize, typeOf(name));
    if (how === 0) out.set(name, data);
    else if (how === 8) out.set(name, new Blob([await unpacked(data)], { type: typeOf(name) }));
    else throw new Error(`"${name}" is packed in a way this cannot read`);
  }
  return out;
}

export async function readPackage(blob) {
  const files = await unzip(blob);
  // (the project may stand in a folder of its own, when the folder was zipped again by hand)
  const projectName = [...files.keys()].find((n) => /(^|\/)project\.live\.json$/.test(n)) || [...files.keys()].find((n) => /\.live\.json$/i.test(n) || /\.json$/i.test(n) && !/manifest\.json$/.test(n));
  if (!projectName) throw new Error('there is no project in this package');
  const root = projectName.slice(0, projectName.lastIndexOf('/') + 1), within = new Map();
  for (const [n, b] of files) if (n.startsWith(root)) within.set(n.slice(root.length), b);
  let project, manifest = null;
  try { project = JSON.parse(await within.get(projectName.slice(root.length)).text()); } catch { throw new Error('the project in this package cannot be read'); }
  try { if (within.has('manifest.json')) manifest = JSON.parse(await within.get('manifest.json').text()); } catch { /* without it all the same */ }
  return { project, files: within, manifest };
}
