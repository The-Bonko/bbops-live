// bbops live — open a database of this browser (IndexedDB), the one way every store of the runtime and the studio does
// it: stores are made the first time (a name, or [name, options]), a browser without IndexedDB or a database that another
// tab holds at an older version gives an error instead of waiting for ever. (Until 30 Dec 2026 each store wrote its own.)
export const openDB = (name, stores, version = 1) => new Promise((done, fail) => {
  if (!globalThis.indexedDB) { fail(new Error('this browser keeps nothing (IndexedDB is off)')); return; }
  const r = indexedDB.open(name, version);
  r.onupgradeneeded = () => { for (const s of stores) { const [n, o] = Array.isArray(s) ? s : [s]; if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, o); } };
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('the store is busy in another tab'));
});
