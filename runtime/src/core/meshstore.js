// bbops live — the volumes Mesh In made of models, kept in the storage of this browser, so the next visit (or a
// render in another tab) does not work them out again.
//
// They are found by what went in: a fingerprint of the bytes of the model, its address (a .gltf reads files beside
// it), the number of cells and the version of the way a volume is made. So nothing here can be out of date when the
// file changes. (The files beside a .gltf are not in the fingerprint: change one of those and give it another name.)
// A volume that was not used for the longest time goes first when there are too many.

const MB = 1 << 20;
export const LIMITS = { disk: 1536 * MB, one: 512 * MB }; // (a test makes them smaller)
const VERSION = 1; // raise it when meshvolume.js makes other volumes of the same model

const OPEN = () => new Promise((done, fail) => {
  const r = indexedDB.open('bbops-live-meshes', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('volumes'); r.result.createObjectStore('about'); };
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
});
let opened = null;
const base = () => (opened ||= OPEN().then((db) => { db.onclose = db.onversionchange = () => { db.close(); opened = null; }; return db; }, (e) => { opened = null; throw e; }));
const ended = (t) => new Promise((done, fail) => { t.oncomplete = () => done(); t.onerror = t.onabort = () => fail(t.error || new Error('the storage of this browser is full')); });
const reply = (r) => new Promise((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
let broken = false, writing = Promise.resolve();

// The key of a model: its bytes, where it came from and the number of cells.
export async function meshKey(bytes, base, n) {
  const head = new TextEncoder().encode(`${VERSION} ${n} ${base}\n`), all = new Uint8Array(head.length + bytes.byteLength);
  all.set(head); all.set(new Uint8Array(bytes), head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// The kept volume of this key, or null: { data (Uint16Array), n, cols, size, extent, triangles }.
export async function keptMesh(key) {
  if (broken || typeof indexedDB === 'undefined') return null;
  try {
    const db = await base(), t = db.transaction(['volumes', 'about'], 'readwrite'), done = ended(t);
    done.catch(() => {});
    const [v, a] = await Promise.all([reply(t.objectStore('volumes').get(key)), reply(t.objectStore('about').get(key))]);
    if (!v || !a) return null;
    a.used = Date.now(); t.objectStore('about').put(a, key);
    // (kept as a Blob since 28 Dec 2026, read off the main thread; before that as the buffer itself)
    return { ...a.volume, data: new Uint16Array(v instanceof Blob ? await v.arrayBuffer() : v) };
  } catch { return null; }
}

// Keep a volume (after it was sent to the worker it is not needed again soon, so this does not hurry).
export function keepMesh(key, name, v) {
  if (broken || typeof indexedDB === 'undefined') return Promise.resolve();
  const bytes = v.data.byteLength;
  if (bytes > LIMITS.one) return Promise.resolve();
  // A Blob: the browser takes it in as it is and writes it away from the main thread. As a buffer IndexedDB copied all of it
  // on the main thread while the picture waited (the island and the tree of Island walk: 268 MB, a quarter of a second).
  // (It is a copy as well: the volume itself goes to the video card and may be given away.)
  const copy = new Blob([v.data]);
  return (writing = writing.then(async () => {
    try {
      const db = await base(), t = db.transaction(['volumes', 'about'], 'readwrite', { durability: 'relaxed' }), done = ended(t), about = t.objectStore('about');
      done.catch(() => {});
      const [keys, all] = await Promise.all([reply(about.getAllKeys()), reply(about.getAll())]);
      const list = keys.map((k, i) => [k, all[i]]).filter(([k]) => k !== key).sort((a, b) => a[1].used - b[1].used);
      let total = list.reduce((s, [, a]) => s + a.bytes, 0);
      while (total + bytes > LIMITS.disk && list.length) { const [k, a] = list.shift(); t.objectStore('volumes').delete(k); about.delete(k); total -= a.bytes; }
      const { data, job, ...volume } = v;
      t.objectStore('volumes').put(copy, key);
      about.put({ name, bytes, used: Date.now(), volume }, key);
      await done;
    } catch (e) { broken = true; console.info(`bbops live: volumes of models are only kept in memory (${e.message || e.name})`); }
  }));
}

// Everything that waits is in the storage when this is done.
export const meshesKept = () => writing;
// What is in the storage: { count, bytes }.
export async function meshFiles() {
  const all = await reply((await base()).transaction('about').objectStore('about').getAll());
  return { count: all.length, bytes: all.reduce((n, a) => n + a.bytes, 0), names: all.map((a) => a.name) };
}
// Throw all of it away.
export async function removeMeshes() {
  await writing;
  const t = (await base()).transaction(['volumes', 'about'], 'readwrite'), done = ended(t);
  t.objectStore('volumes').clear(); t.objectStore('about').clear();
  await done;
}
