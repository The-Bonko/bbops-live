// bbops live — files too large to travel inside a project: films.
//
// A project is one small text file. A film chosen in the studio stays in the
// storage of this browser, and the project holds its name there:
//
//   local:<key>/<name of the file>
//
// The key comes from what is in the file, so the same film chosen twice is kept
// once. On another computer, or on a page at another address, it is not there:
// then choose it again, or give the film an address.

const OPEN = () => new Promise((done, fail) => {
  const r = indexedDB.open('bbops-live-files', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
});
async function ask(mode, what) {
  const db = await OPEN();
  try {
    return await new Promise((done, fail) => {
      const t = db.transaction('files', mode), r = what(t.objectStore('files'));
      t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => fail(t.error);
    });
  } finally { db.close(); }
}

export const isLocal = (src) => String(src).startsWith('local:');
export const localName = (src) => decodeURIComponent(String(src).slice(String(src).indexOf('/') + 1));

// Keep a file; gives the text a project holds for it.
export async function keepFile(file) {
  const MB = 1 << 20, n = file.size;
  // The whole of a large film is slow to read: its size, its begin, its middle and its end say which one it is.
  const parts = n <= 3 * MB ? [file] : [file.slice(0, MB), file.slice(n >> 1, (n >> 1) + MB), file.slice(n - MB)];
  const bytes = await new Blob([String(n), ...parts]).arrayBuffer();
  const key = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!(await ask('readonly', (s) => s.count(key)))) await ask('readwrite', (s) => s.put(file, key));
  navigator.storage?.persist?.().catch(() => {}); // the browser may say no: it then clears it when the disk is full
  return `local:${key}/${encodeURIComponent(file.name)}`;
}

// Is a "local:" name kept in this browser?
export async function hasFile(src) {
  if (!isLocal(src)) return false;
  return (await ask('readonly', (s) => s.count(src.slice(6, src.indexOf('/'))))) > 0;
}

// The bytes behind an address or behind a "local:" name.
export async function readFile(src) {
  if (isLocal(src)) {
    const file = await ask('readonly', (s) => s.get(src.slice(6, src.indexOf('/'))));
    if (!file) throw new Error(`the film "${localName(src)}" is not in this browser: choose the file again`);
    return file;
  }
  const r = await fetch(src);
  if (!r.ok) throw new Error(`the film "${src.slice(0, 80)}" could not be loaded (${r.status})`);
  return r.blob();
}
