// bbops live studio — the files a project uses: Package, open a package, and Missing files to link again.
//
// A film or a sound take chosen in the studio stays in this browser (core/files.js, local:…); a file can also be given by
// its address. Package puts the project and all of those in one .live.zip (core/package.js), to take it to another
// computer, a kiosk or a Player. Opening that file puts the films and takes in this browser again, and the pictures and
// fonts in the project. What a project names but cannot find is listed, with a way to choose it again; "Find in a
// folder" links every missing file that has the same name.
//
//   const assets = createAssets({ bar, get, base, put, open, embed, saveAs, name });
//   assets.check(quiet)    list the files; quiet: only when some are missing
//   assets.pack()          save the project as a .live.zip
//   assets.openPackage(file)
//   assets.link(files)     link every missing file that has the name of one of these again

import { isLocal, keepFile, localName, readFile, hasFile } from '../runtime/src/core/files.js';
import { ASSETS, PACKAGE, PROJECT_FILE, assetsIn, kindOf, readPackage, swap, typeOf, zip } from '../runtime/src/core/package.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const ACCEPT = { video: 'video/*', audio: 'audio/*', font: '.woff2,.woff,.ttf,.otf', lottie: '.json,.lottie', image: 'image/*' };
const nameOf = (v) => (isLocal(v) ? localName(v) : decodeURIComponent(v.split(/[?#]/)[0].split('/').pop() || 'file'));
const sizeOf = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB');
const dataUrl = (blob) => new Promise((done, no) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

// get(): the project file as it would be saved; base(): the address its relative addresses are read from;
// put(project): the project with other files in it, as one step to undo; open(project, name): a project to open.
export function createAssets({ bar, get, base, put, open, embed, saveAs, name }) {
  let said = '', list = null;
  const where = (v) => (isLocal(v) ? 'in this browser' : v.startsWith(ASSETS) ? 'in the package' : 'by address');
  const address = (v) => new URL(v, base()).href;
  async function there(v) {
    try {
      if (isLocal(v)) return await hasFile(v);
      if (v.startsWith(ASSETS)) return false; // (a package that was opened without this file)
      const r = await fetch(address(v), { method: 'HEAD' });
      return r.ok;
    } catch { return false; }
  }
  async function read(v) { return isLocal(v) ? readFile(v) : (await fetch(address(v))).blob(); }
  async function look() { const found = assetsIn(get()); return Promise.all(found.map(async (v) => ({ v, name: nameOf(v), where: where(v), ok: await there(v) }))); }

  // A file chosen for one that is missing: a film or a sound into this browser, a picture or a font into the project.
  const take = (file, kind) => (kind === 'video' || kind === 'audio' ? keepFile(file) : embed(file, ACCEPT[kind]));
  async function relink(pairs) {
    const map = new Map();
    for (const [v, file] of pairs) map.set(v, await take(file, kindOf(nameOf(v))));
    if (map.size) put(swap(get(), map));
    return map.size;
  }
  const choose = (accept, many, folder = false) => new Promise((done) => {
    const i = el('input', { type: 'file', accept, multiple: many }); if (folder) i.webkitdirectory = true;
    i.onchange = () => done([...i.files]); i.oncancel = () => done([]); i.click();
  });

  async function draw() {
    const out = [], missing = list.filter((a) => !a.ok);
    out.push(el('span', { textContent: said || (list.length ? `This project uses ${list.length} file${list.length === 1 ? '' : 's'}${missing.length ? `, ${missing.length} missing` : ', all there'}.` : 'This project uses no files: everything is inside it.') }));
    for (const a of missing) {
      out.push(el('button', { type: 'button', className: 'go', textContent: `${a.name} · missing · Choose…`, title: `Was ${a.where}: ${a.v.slice(0, 120)}. Choose the file again; every place that uses it gets it`,
        onclick: async () => { const [f] = await choose(ACCEPT[kindOf(a.name)], false); if (f) { await relink([[a.v, f]]); said = `${a.name} is linked again.`; await check(); } } }));
    }
    if (missing.length) out.push(el('button', { type: 'button', textContent: 'Find in a folder…', title: 'Choose a folder: every missing file with the same name in it is linked again',
      onclick: async () => {
        const n = await link(await choose('', true, true)); said = `${n} of ${missing.length} missing file${missing.length === 1 ? '' : 's'} linked again.`; await check();
      } }));
    out.push(el('button', { type: 'button', textContent: 'Package…', title: 'Save the project with all its files in one .live.zip, for another computer, a kiosk or a Player', onclick: () => pack() }));
    out.push(el('button', { type: 'button', textContent: '✕', title: 'Close', onclick: () => { bar.hidden = true; said = ''; } }));
    bar.classList.toggle('wrong', missing.length > 0);
    bar.replaceChildren(...out); bar.hidden = false;
  }
  // Every missing file that has the same name as one of these files.
  async function link(files) {
    const now = list || await look(), byName = new Map(files.map((f) => [f.name.toLowerCase(), f]));
    return relink(now.filter((a) => !a.ok).map((a) => [a.v, byName.get(a.name.toLowerCase())]).filter(([, f]) => f));
  }
  async function check(quiet = false) {
    list = await look();
    if (quiet && list.every((a) => a.ok)) return list;
    await draw(); said = '';
    return list;
  }

  async function pack() {
    const project = get(), found = assetsIn(project), map = new Map(), taken = new Set(), files = [], gone = [];
    said = 'Packing…'; list = list || []; await draw();
    for (const v of found) {
      let blob; try { blob = await read(v); if (!blob || (!isLocal(v) && blob.size === 0)) throw new Error('empty'); } catch { gone.push(nameOf(v)); continue; }
      let file = nameOf(v).replace(/[\\/:*?"<>|]+/g, '-') || 'file';
      for (let n = 2; taken.has(file.toLowerCase()); n++) file = file.replace(/(-\d+)?(\.\w+)?$/, (m, x, ext = '') => `-${n}${ext}`);
      taken.add(file.toLowerCase()); map.set(v, ASSETS + file);
      files.push({ name: ASSETS + file, blob, was: v });
    }
    const { page, ...rest } = project; // (the page of the studio is no part of a package)
    const text = JSON.stringify(swap(rest, map), null, 1) + '\n';
    const manifest = { kind: PACKAGE, version: 1, made: new Date().toISOString(), assets: files.map((f) => ({ path: f.name, was: isLocal(f.was) ? 'kept in a browser' : f.was, size: f.blob.size })), missing: gone };
    const blob = await zip([{ name: PROJECT_FILE, blob: new Blob([text], { type: 'application/json' }) }, { name: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 1)]) }, ...files]);
    const fileName = (name() || 'project') + '.live.zip';
    try { await saveAs(blob, fileName); } catch (e) { if (e.name === 'AbortError') { said = ''; bar.hidden = true; return null; } said = 'Could not save the package: ' + e.message; await check(); return null; }
    said = `Packed: ${fileName}, ${sizeOf(blob.size)}, ${files.length} file${files.length === 1 ? '' : 's'}` + (gone.length ? `. Not in it, because they are missing: ${gone.join(', ')}` : '.');
    await check();
    return blob;
  }

  async function openPackage(file) {
    const { project, files } = await readPackage(file), map = new Map();
    for (const v of assetsIn(project).filter((v) => v.startsWith(ASSETS))) {
      const blob = files.get(v); if (!blob) continue; // stays missing: it is listed when the project opens
      const nm = v.slice(ASSETS.length), kind = kindOf(nm), typed = new File([blob], nm, { type: typeOf(nm) });
      if (kind === 'video' || kind === 'audio') map.set(v, await keepFile(typed));
      else if (/\.svg$/i.test(nm)) map.set(v, 'data:image/svg+xml,' + encodeURIComponent(await blob.text()));
      else if (/\.json$/i.test(nm)) map.set(v, 'data:application/json,' + encodeURIComponent(await blob.text()));
      else map.set(v, await dataUrl(typed));
    }
    open(swap(project, map), file.name.replace(/\.live\.zip$|\.zip$/i, '') + '.live.json');
  }

  return { check, pack, openPackage, link, get list() { return list; } };
}
