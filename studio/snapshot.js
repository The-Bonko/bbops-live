// bbops live studio — a still of the studio's own canvas as it was last seen, shown as its poster when the studio opens
// that same canvas again, until its kernels are built (plan/first-picture-27-dec-2026.md).
//
// One record in an IndexedDB store of its own, apart from what keep.js keeps: a still that cannot be written or read
// never touches the kept work. It carries the sign of the graph it shows: a canvas that is any other graph gets none.
//
//   const read = readSnapshot();          a promise of { sign, blob } or null, begun once when the studio loads
//   writeSnapshot(sign, blob)             keep this still (the newest call wins)
//   dropSnapshot()                        forget it (the canvas became another graph)
//   signOf(graph)                         a short sign of a graph, the same for the same text

const DB = 'bbops-live-studio-snapshot', STORE = 'one', KEY = 'last';
let opened = null;
const db = () => (opened ||= new Promise((ok, no) => {
  if (!globalThis.indexedDB) { no(new Error('no IndexedDB')); return; }
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE);
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('busy'));
}));
const ask = (mode, fn) => db().then((d) => new Promise((ok) => {
  const t = d.transaction(STORE, mode), q = fn(t.objectStore(STORE));
  t.oncomplete = () => ok(q.result ?? null); t.onerror = t.onabort = () => ok(null);
})).catch(() => null);

export const signOf = (graph) => {
  const t = JSON.stringify(graph ?? null);
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}:${t.length}`;
};
export const readSnapshot = () => ask('readonly', (s) => s.get(KEY)).then((r) => (r?.blob instanceof Blob && r.sign ? r : null));
export const writeSnapshot = (sign, blob) => (blob ? ask('readwrite', (s) => s.put({ sign, blob, at: Date.now() }, KEY)) : Promise.resolve(null));
export const dropSnapshot = () => ask('readwrite', (s) => s.delete(KEY));
