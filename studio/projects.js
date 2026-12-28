// bbops live studio — the Projects window: your projects with their pictures, and their versions.
//
// A project is a folder (projectfolder.js) in a folder of projects that you choose once; the browser remembers that
// folder (its handle is kept in IndexedDB) and asks again for leave to write in it after a restart. Opening a project
// makes Save write into its folder: the project file, a picture, a version with a picture, and a copy of the films and
// takes the project keeps in this browser. Every ten minutes of work that is not saved an "auto" version is written
// beside it, never over the project file. Without a folder (Firefox, Safari) the window shows what this browser kept.
//
//   const projects = createProjects({ host, io });
//   projects.show()              the window;  projects.hide()
//   projects.dir                 the folder of the open project, or null (also when another file was opened since:
//                                the folder counts as long as Save writes to the file of the project in it)
//   await projects.saved(text)   after Save wrote project.live.json: the picture, a version, the assets
//   await projects.use(root)     take this folder as the folder of projects (the tests give the storage of the origin)
//   await projects.openDir(dir)  open the project in that folder
//
// io: { text()                 the project as Save writes it
//       picture()              an OffscreenCanvas of the Output now, or null
//       playing()              does the clock run
//       open(project, name, handle)   put this project in the studio; Save then writes to handle (null: Save asks)
//       handle()               the file Save writes to now;  adopt(handle, name) Save writes there from now on;  save()
//       dirty()                are there changes that are not saved
//       name()                 a name for the open work
//       kept()                 [{ id, at, comps, size, open }] of keep.js;  restore(id) opens one of those
//       said(html)             a short word in the note of the studio
//       destination()          what the project is made for now: 'low' (Web), 'high' (Screen), 'ultra' (Render), 'auto'
//       destine(q)             make it that (the graph is built again) }

import { isLocal, keepFile, readFile } from '../runtime/src/core/files.js';
import { assetsIn, swap } from '../runtime/src/core/package.js';
import { PROJECT, listProjects, listVersions, makeProject, readAssets, readProject, writeAssets, writePictures, writeVersion } from './projectfolder.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const DB = 'bbops-live-studio-projects', AUTO = 10 * 60e3, PIC = 480, STRIP_FRAMES = 12, STRIP_EVERY = 120;
const when = (t) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const sizeOf = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const canFolder = () => typeof globalThis.showDirectoryPicker === 'function';

// The folder of projects, kept between visits (a handle can be kept in IndexedDB, not in localStorage).
function store(mode, what) {
  return new Promise((done, fail) => {
    if (!globalThis.indexedDB) { fail(new Error('no IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kept');
    r.onerror = () => fail(r.error);
    r.onsuccess = () => {
      const db = r.result, t = db.transaction('kept', mode), q = what(t.objectStore('kept'));
      t.oncomplete = () => { db.close(); done(q.result); }; t.onerror = t.onabort = () => { db.close(); fail(t.error); };
    };
  });
}
const keepRoot = (h) => store('readwrite', (s) => s.put(h, 'root')).catch(() => {});
const keptRoot = () => store('readonly', (s) => s.get('root')).catch(() => null);
async function allowed(h, ask) {
  if (!h?.queryPermission) return true; // (the storage of the origin needs no leave)
  const o = { mode: 'readwrite' };
  if ((await h.queryPermission(o)) === 'granted') return true;
  return ask ? (await h.requestPermission(o)) === 'granted' : false;
}

// A picture of a canvas, at most PIC wide, as a webp Blob.
async function shrink(c, w = PIC) {
  if (!c?.width) return null;
  const k = Math.min(1, w / c.width), out = new OffscreenCanvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
  out.getContext('2d').drawImage(c, 0, 0, out.width, out.height);
  return out.convertToBlob({ type: 'image/webp', quality: 0.82 });
}

export function createProjects({ host, io }) {
  let root = null, home = null, mine = null, open = false, view = null, filter = '', lastAuto = Date.now(), urls = [];
  const head = el('div', { className: 'pjhead' }), body = el('div', { className: 'pjbody' });
  host.append(head, body);
  host.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); hide(); } });
  // The folder of the open project: only while Save still writes into it.
  const here = () => (home && mine && io.handle() === mine ? home : null);
  const ready = keptRoot().then((h) => { if (h && !root) root = h; });

  const forget = () => { for (const u of urls) URL.revokeObjectURL(u); urls = []; };
  const track = (list) => { for (const x of list) for (const k of ['preview', 'strip', 'picture']) if (x[k]) urls.push(x[k]); return list; };

  async function use(h) { root = h; await keepRoot(h); if (open) await draw(); }
  async function choose() {
    try { const h = await showDirectoryPicker({ id: 'bbops-live-projects', mode: 'readwrite' }); await use(h); }
    catch (e) { if (e.name !== 'AbortError') io.said(`<p><b>Could not use that folder.</b> ${String(e.message).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`); }
  }

  // Open a project folder: missing kept files come back from assets/ first (by their local name, as a package does).
  async function openDir(d, { asCopy = false, version = null } = {}) {
    const { text, handle } = await readProject(d);
    let p = JSON.parse(version ? await (await version.handle.getFile()).text() : text);
    const wanted = assetsIn(p).filter(isLocal);
    if (wanted.length) {
      const files = await readAssets(d), map = new Map();
      for (const r of wanted) {
        const f = files.get(r);
        if (!f) continue;
        try { await readFile(r); } catch { const got = await keepFile(f); if (got !== r) map.set(r, got); } // (only when it is not in this browser)
      }
      if (map.size) p = swap(p, map);
    }
    io.open(p, asCopy ? `${d.name} copy.live.json` : `${d.name}.live.json`, asCopy ? null : handle);
    if (asCopy) { home = mine = null; } else { home = d; mine = handle; }
    lastAuto = Date.now();
    hide();
  }

  // After Save wrote the project file: the picture of now (and a strip while it plays), a version, the kept files.
  async function saved(text) {
    const dir = here();
    if (!dir) return;
    lastAuto = Date.now();
    const pic = await shrink(io.picture());
    await writeVersion(dir, text, pic);
    await writePictures(dir, pic, null);
    try { await writeAssets(dir, assetsIn(JSON.parse(text)).filter(isLocal), readFile); } catch { /* Missing files says what is gone */ }
    if (io.playing()) stripLater(dir);
  }
  // Twelve pictures while it plays, in one row: the card plays them when the mouse is over it.
  async function stripLater(d) {
    const shots = [];
    for (let i = 0; i < STRIP_FRAMES && io.playing(); i++) { const c = io.picture(); if (c) shots.push(c); await sleep(STRIP_EVERY); }
    if (shots.length < STRIP_FRAMES || d !== here()) return;
    const w = 240, h = Math.round(w * shots[0].height / shots[0].width), row = new OffscreenCanvas(w * shots.length, h), x = row.getContext('2d');
    shots.forEach((c, i) => x.drawImage(c, i * w, 0, w, h));
    try { await writePictures(d, await shrink(shots[0]), await row.convertToBlob({ type: 'image/webp', quality: 0.75 })); } catch { /* the still stays */ }
  }
  // Every ten minutes of work that is not saved: a version beside the project, never over it.
  setInterval(async () => {
    const dir = here();
    if (!dir || !io.dirty() || Date.now() - lastAuto < AUTO) return;
    lastAuto = Date.now();
    try { await writeVersion(dir, io.text(), await shrink(io.picture()), true); } catch { /* the next round tries again */ }
  }, 30e3);

  // Save what is open as a new project in the folder of projects.
  async function saveNew(name) {
    if (!root || !(await allowed(root, true))) return;
    const d = await makeProject(root, name || io.name()), handle = await d.getFileHandle(PROJECT, { create: true });
    home = d; mine = handle; io.adopt(handle, `${d.name}.live.json`);
    await io.save(); // (the studio's Save: the file, then saved() for the rest)
    if (open) await draw();
  }

  // ------------------------------------------------------------------ the window
  function card({ pic, strip, title, lines, buttons, open: go, now }) {
    const img = el('div', { className: 'pjpic' + (pic ? '' : ' none') });
    if (pic) img.style.backgroundImage = `url("${pic}")`;
    if (strip) {
      img.onmouseenter = () => { img.style.backgroundImage = `url("${strip}")`; img.classList.add('plays'); };
      img.onmouseleave = () => { img.style.backgroundImage = pic ? `url("${pic}")` : ''; img.classList.remove('plays'); };
    }
    const c = el('div', { className: 'pjcard' + (now ? ' now' : '') }, img, el('b', { textContent: title }), ...lines.map((t) => el('span', { textContent: t })),
      el('div', { className: 'pjbtns' }, ...buttons.map(([t, f, tip]) => el('button', { type: 'button', textContent: t, title: tip || '', onclick: (e) => { e.stopPropagation(); f(); } }))));
    if (go) { img.onclick = go; img.title = 'Open'; }
    return c;
  }
  async function draw() {
    forget();
    const out = [], top = [el('h3', { textContent: view ? `${view.name}: versions` : 'Projects' })];
    if (view) top.push(el('button', { type: 'button', textContent: '← All projects', onclick: () => { view = null; draw(); } }));
    else if (canFolder() || root) {
      const search = el('input', { type: 'search', placeholder: 'Search', value: filter, id: 'pj-search', oninput: () => { filter = search.value; drawList(); } });
      top.push(search);
      if (root) top.push(el('button', { type: 'button', className: 'go', textContent: 'Save as new project', title: 'Make a project folder of what is open, in ' + root.name, onclick: () => ask() }));
      if (canFolder()) top.push(el('button', { type: 'button', textContent: root ? `Folder: ${root.name}` : 'Choose a folder for projects', title: 'The folder your projects live in, one folder each', onclick: choose }));
    }
    top.push(el('button', { type: 'button', className: 'x', textContent: '✕', title: 'Close (Esc)', onclick: hide }));
    head.replaceChildren(...top);

    let drawList = () => {};
    if (view) {
      const list = track(await listVersions(view.dir));
      out.push(el('p', { className: 'pjsay', textContent: list.length ? 'A version at every save, and every ten minutes of work that was not saved (auto). The last 20 stay. Opening one puts it on the canvas; Save makes it the project again.' : 'No versions yet: the first comes with the next save.' }));
      out.push(el('div', { className: 'pjgrid' }, ...list.map((v) => card({ pic: v.picture, title: v.name, lines: [when(v.at) + (v.auto ? ' · not saved by hand' : '')],
        buttons: [['Open', () => openDir(view.dir, { version: v }), 'Put this version on the canvas']], open: () => openDir(view.dir, { version: v }) }))));
    } else if (!root) {
      out.push(el('p', { className: 'pjsay', textContent: canFolder()
        ? 'Choose a folder for your projects. Each project becomes a folder in it, with its pictures, its versions and a copy of its films, and shows here with a picture.'
        : 'This browser cannot give the studio a folder (Chrome and Edge can). What it kept of the canvas:' }));
    } else if (!(await allowed(root, false))) {
      out.push(el('p', { className: 'pjsay' }, `The browser asks again before the studio may use "${root.name}".`), el('p', {}, el('button', { type: 'button', className: 'go', textContent: 'Allow', onclick: async () => { if (await allowed(root, true)) draw(); } })));
    } else {
      const list = track(await listProjects(root)), grid = el('div', { className: 'pjgrid' });
      drawList = () => {
        const f = filter.trim().toLowerCase(), shown = list.filter((p) => !f || p.name.toLowerCase().includes(f));
        grid.replaceChildren(...shown.map((p) => card({
          pic: p.preview, strip: p.strip, title: p.name, now: p.name === here()?.name,
          lines: [`${when(p.at)} · ${p.comps} comp${p.comps === 1 ? '' : 's'} · ${sizeOf(p.size)}`],
          open: () => openDir(p.dir),
          buttons: [['Open', () => openDir(p.dir)], ['Versions', () => { view = p; draw(); }, 'Every saved version, with its picture'], ['Copy', () => openDir(p.dir, { asCopy: true }), 'Open as a new piece of work: Save asks where it goes']],
        })));
        if (!shown.length) grid.append(el('p', { className: 'pjsay', textContent: list.length ? 'No project has that in its name.' : 'No projects in this folder yet. "Save as new project" makes the first one of what is open.' }));
      };
      drawList(); out.push(grid);
    }
    // What this browser kept, as before (keep.js): also without a folder.
    if (!view) {
      const kept = await io.kept();
      if (kept.length) out.push(el('h4', { textContent: 'Kept in this browser' }), el('div', { className: 'pjkept' }, ...kept.map((v) => el('button', {
        type: 'button', disabled: v.open, className: v.open ? 'on' : '', textContent: `${when(v.at)} · ${v.comps} comp${v.comps === 1 ? '' : 's'} · ${sizeOf(v.size)}`,
        title: v.open ? 'This is what is open now' : 'Open this version of the canvas', onclick: () => io.restore(v.id),
      }))));
    }
    body.replaceChildren(...out);
  }
  // A new project says what it is made for, where it starts: that is the destination, the rest follows from it.
  const DESTINATIONS = [['low', 'Web', 'A page on any device: inside the budget of a phone'], ['high', 'Screen', 'Realtime on a known desktop card: a screen of its own, a kiosk, a show'], ['ultra', 'Render', 'Rendered offline: the heaviest look, fast while it plays and full when it stands still']];
  function ask() {
    body.querySelector('.pjask')?.remove();
    const name = el('input', { type: 'text', id: 'pj-name', value: io.name(), ariaLabel: 'Name of the project' });
    let dest = ['low', 'high', 'ultra'].includes(io.destination()) ? io.destination() : 'high';
    const seg = el('span', { className: 'pjdest', role: 'group', ariaLabel: 'Target' }, ...DESTINATIONS.map(([q, label, tip]) => el('button', {
      type: 'button', textContent: label, title: tip, className: q === dest ? 'on' : '', onclick: (e) => { dest = q; for (const b of seg.children) b.classList.toggle('on', b === e.currentTarget); },
    })));
    const go = async () => {
      if (dest !== io.destination()) { io.destine(dest); for (let i = 0; i < 100 && io.destination() !== dest; i++) await sleep(50); } // (the page says so when it was built again)
      saveNew(name.value).catch((e) => io.said(`<p><b>Could not save the project.</b> ${String(e.message).replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</p>`));
    };
    name.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    body.prepend(el('div', { className: 'pjask' }, el('span', { textContent: 'Name' }), name, el('span', { textContent: 'target' }), seg, el('button', { type: 'button', className: 'go', textContent: 'Save', onclick: go })));
    name.focus(); name.select();
  }
  async function show() { await ready; open = true; host.hidden = false; view = null; await draw(); host.querySelector('#pj-search')?.focus(); }
  function hide() { open = false; host.hidden = true; forget(); }

  return {
    show, hide, use, openDir, saved, saveNew, choose,
    get dir() { return here(); }, get root() { return root; }, get shown() { return open; },
    // (for the tests: the next auto version as if ten minutes went by)
    async autoNow() { const dir = here(); if (!dir || !io.dirty()) return null; lastAuto = Date.now(); return writeVersion(dir, io.text(), await shrink(io.picture()), true); },
  };
}
