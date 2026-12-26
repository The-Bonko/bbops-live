// bbops live studio — a project as a folder on disk: what is in it, and how it is written and read.
//
// A project folder is an unpacked .live.zip with a face:
//
//   project.live.json     the project, as Save writes it
//   preview.webp          a picture of the Output at the last save; strip.webp, a row of pictures while it played
//   assets/               a copy of every file the project keeps in this browser (films, takes, meshes), and
//   assets/map.json       which kept file ("local:…") each one is, so another browser gets them back
//   versions/v004.live.json, v004.webp   a version at every save (and "v005 auto" every ten minutes of work), the last 20
//
// Only the standard handles of the File System Access API are used (getDirectoryHandle, getFileHandle, values,
// createWritable, removeEntry), so the same code works on a folder the browser gives (Chrome, Edge), on the storage
// of the origin (navigator.storage.getDirectory(), the tests), and on the disk of the standalone later.
//
//   await listProjects(root)              [{ name, dir, at, size, comps, preview, strip }] newest first (blob addresses)
//   await readProject(dir)                { text, file, handle }
//   await writeProject(dir, text)         the project file (a version is not made here)
//   await writeVersion(dir, text, picture, auto)  the next version; the oldest past LIMIT go
//   await listVersions(dir)               [{ n, auto, at, name, picture }] newest first
//   await writePictures(dir, preview, strip)      Blobs or null
//   await writeAssets(dir, refs, read)    copies kept files that are not in assets/ yet: refs are "local:…" addresses,
//                                         read(ref) gives the Blob (or throws); says how many were written
//   await readAssets(dir)                 Map "local:…" -> File, of what assets/map.json names
//   await makeProject(root, name)         a new folder (the name made unique), its handle
//   cleanName(name)                       a name that every file system takes

export const PROJECT = 'project.live.json', PREVIEW = 'preview.webp', STRIP = 'strip.webp', ASSETS = 'assets', MAP = 'map.json', VERSIONS = 'versions';
export const LIMIT = 20;

export const cleanName = (s) => String(s || '').replace(/\.live(\.json|\.zip)?$|\.json$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[\s.-]+|[\s.]+$/g, '').slice(0, 80) || 'project';
const versionName = (n, auto) => `v${String(n).padStart(3, '0')}${auto ? ' auto' : ''}`;
const VERSION = /^v(\d+)( auto)?\.live\.json$/;

async function fileIn(dir, name) { try { return await dir.getFileHandle(name); } catch { return null; } }
async function folderIn(dir, name, create = false) { try { return await dir.getDirectoryHandle(name, { create }); } catch { return null; } }
async function write(dir, name, data) {
  const h = await dir.getFileHandle(name, { create: true }), w = await h.createWritable();
  await w.write(data); await w.close();
  return h;
}
async function entries(dir) { const out = []; for await (const h of dir.values()) out.push(h); return out; }
const url = (file) => (file && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '');

// How many comps a project has, read from its text without building it.
function compsOf(text) { try { const p = JSON.parse(text); return Array.isArray(p.comps) ? p.comps.length : 1; } catch { return 0; } }

export async function listProjects(root) {
  const out = [];
  for (const h of await entries(root)) {
    if (h.kind !== 'directory') continue;
    const f = await fileIn(h, PROJECT);
    if (!f) continue;
    const file = await f.getFile(), pic = await fileIn(h, PREVIEW), strip = await fileIn(h, STRIP);
    out.push({ name: h.name, dir: h, at: file.lastModified, size: file.size, comps: compsOf(await file.text()), preview: pic ? url(await pic.getFile()) : '', strip: strip ? url(await strip.getFile()) : '' });
  }
  return out.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
}

export async function readProject(dir) {
  const handle = await dir.getFileHandle(PROJECT), file = await handle.getFile();
  return { text: await file.text(), file, handle };
}
export const writeProject = (dir, text) => write(dir, PROJECT, text);

export async function writePictures(dir, preview, strip) {
  if (preview) await write(dir, PREVIEW, preview);
  if (strip) await write(dir, STRIP, strip);
  else if (preview) try { await dir.removeEntry(STRIP); } catch { /* there was none */ } // (an old strip would show another picture)
}

export async function listVersions(dir) {
  const v = await folderIn(dir, VERSIONS);
  if (!v) return [];
  const all = await entries(v), pics = new Map(all.filter((h) => h.kind === 'file' && /\.webp$/.test(h.name)).map((h) => [h.name.replace(/\.webp$/, ''), h]));
  const out = [];
  for (const h of all) {
    const m = h.kind === 'file' && VERSION.exec(h.name);
    if (!m) continue;
    const name = h.name.replace(/\.live\.json$/, ''), file = await h.getFile(), pic = pics.get(name);
    out.push({ n: +m[1], auto: !!m[2], at: file.lastModified, name, handle: h, picture: pic ? url(await pic.getFile()) : '' });
  }
  return out.sort((a, b) => b.n - a.n);
}

// The next version: one number higher than the highest there is. Not when the newest has the same text: a save that
// changed nothing makes no version.
export async function writeVersion(dir, text, picture = null, auto = false) {
  const now = await listVersions(dir), top = now[0];
  if (top && (await (await top.handle.getFile()).text()) === text) return null;
  const v = await folderIn(dir, VERSIONS, true), name = versionName((top?.n || 0) + 1, auto);
  await write(v, name + '.live.json', text);
  if (picture) await write(v, name + '.webp', picture);
  for (const old of now.slice(LIMIT - 1)) { // (the oldest past the twenty, after the new one is safely there)
    try { await v.removeEntry(old.name + '.live.json'); } catch { /* stays */ }
    try { await v.removeEntry(old.name + '.webp'); } catch { /* had none */ }
  }
  return name;
}

async function readMap(a) {
  const f = a && await fileIn(a, MAP);
  if (!f) return {};
  try { const m = JSON.parse(await (await f.getFile()).text()); return m && typeof m === 'object' ? m : {}; } catch { return {}; }
}
export async function writeAssets(dir, refs, read, nameOf = (r) => decodeURIComponent(String(r).slice(String(r).indexOf('/') + 1))) {
  if (!refs.length) return 0;
  const a = await folderIn(dir, ASSETS, true), map = await readMap(a), taken = new Set(Object.values(map).map((n) => n.toLowerCase()));
  let wrote = 0;
  for (const r of refs) {
    if (map[r] && await fileIn(a, map[r])) continue;
    let blob; try { blob = await read(r); } catch { continue; } // (gone from this browser: Missing files says so)
    if (!blob) continue;
    let name = String(nameOf(r) || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^[\s.]+|[\s.]+$/g, '').slice(-80) || 'file';
    for (let n = 2; taken.has(name.toLowerCase()) || name.toLowerCase() === MAP; n++) name = name.replace(/(-\d+)?(\.\w+)?$/, (m, x, ext = '') => `-${n}${ext}`);
    taken.add(name.toLowerCase());
    await write(a, name, blob); map[r] = name; wrote++;
  }
  if (wrote) await write(a, MAP, JSON.stringify(map, null, 1));
  return wrote;
}
export async function readAssets(dir) {
  const a = await folderIn(dir, ASSETS), map = await readMap(a), out = new Map();
  for (const [r, name] of Object.entries(map)) { const f = await fileIn(a, name); if (f) out.set(r, await f.getFile()); }
  return out;
}

export async function makeProject(root, name) {
  const base = cleanName(name), names = new Set((await entries(root)).map((h) => h.name.toLowerCase()));
  let pick = base;
  for (let n = 2; names.has(pick.toLowerCase()); n++) pick = `${base} ${n}`;
  return root.getDirectoryHandle(pick, { create: true });
}
