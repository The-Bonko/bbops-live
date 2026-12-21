// bbops live — the depths a Live Depth already made of a film, so each picture of it goes through the model once.
//
// They are found by what the model saw: a fingerprint of the picture as it goes in (depths.js makes it on the video
// card). So nothing here can be out of date. Another film, a moved slider or a Contrast in front gives another picture,
// and with that another fingerprint; back to how it was, and the old depth is found again.
//
// What is kept is what the model gave, before its range: 16 bits a number, 300 KB a picture at 518 x 294.
// The last ones are in memory, all of them in the storage of this browser, where a render and the next visit find them.
// They are kept per film (with the size, the file of the model and the video card): a film that was not used for the
// longest time goes first when there are too many.

const MB = 1 << 20;
export const LIMITS = { memory: 256 * MB, disk: 1024 * MB, waiting: 64 * MB }; // (a test makes them smaller)

const OPEN = () => new Promise((done, fail) => {
  const r = indexedDB.open('bbops-live-depths', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('depths'); r.result.createObjectStore('films'); };
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error);
});
let opened = null; // stays open: it is asked for at every picture
const base = () => (opened ||= OPEN().then((db) => { db.onclose = db.onversionchange = () => { db.close(); opened = null; }; return db; }, (e) => { opened = null; throw e; }));
const ended = (t) => new Promise((done, fail) => { t.oncomplete = () => done(); t.onerror = t.onabort = () => fail(t.error || new Error('the storage of this browser is full')); });
const reply = (r) => new Promise((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });

// Other pages and frames of this site hear it when all is thrown away.
const news = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('bbops-live-depths');
const films = new Map(); // key -> the film, as film() below gives it
const recent = new Map(); // "film fingerprint" -> bytes, the last used at the end
let held = 0, queue = new Map(), waiting = 0, timer = 0, writing = Promise.resolve(), broken = false, round = 0;

function remember(id, bytes) {
  if (recent.has(id)) recent.delete(id); else held += bytes.byteLength;
  recent.set(id, bytes);
  for (const [k, b] of recent) { if (held <= LIMITS.memory) break; recent.delete(k); held -= b.byteLength; }
}
function forget() {
  round++; recent.clear(); queue.clear(); held = waiting = 0;
  for (const f of films.values()) f.count = f.bytes = 0;
}
if (news) news.onmessage = forget;

// What waits goes to the storage, a few at a time in one go.
function flush() {
  clearTimeout(timer); timer = 0;
  return (writing = writing.then(async () => {
    if (!queue.size || broken) return;
    const mine = queue, now = round; queue = new Map(); waiting = 0;
    try {
      const db = await base();
      if (now !== round) return;
      const t = db.transaction(['depths', 'films'], 'readwrite', { durability: 'relaxed' }), done = ended(t), depths = t.objectStore('depths'), list = t.objectStore('films');
      done.catch(() => {});
      const [keys, infos] = await Promise.all([reply(list.getAllKeys()), reply(list.getAll())]), all = new Map(keys.map((k, i) => [k, infos[i]]));
      let total = infos.reduce((n, f) => n + f.bytes, 0);
      for (const { film, print, bytes } of mine.values()) {
        const f = all.get(film.key) || { name: film.name, count: 0, bytes: 0 };
        f.used = Date.now(); all.set(film.key, f);
        if (await reply(depths.count([film.key, print]))) continue; // another page was first
        while (total + bytes.byteLength > LIMITS.disk) { // the film that was not used for the longest time goes
          const old = [...all].filter(([k]) => k !== film.key).sort((a, b) => a[1].used - b[1].used)[0];
          if (!old) break;
          depths.delete(IDBKeyRange.bound([old[0], ''], [old[0], '\uffff'])); list.delete(old[0]); all.delete(old[0]); total -= old[1].bytes;
        }
        if (total + bytes.byteLength > LIMITS.disk) continue; // this film alone is too long: the rest is made again
        depths.put(bytes, [film.key, print]); f.count++; f.bytes += bytes.byteLength; total += bytes.byteLength;
      }
      for (const { film } of mine.values()) { const f = all.get(film.key); if (f) { list.put(f, film.key); film.count = f.count; film.bytes = f.bytes; } }
      await done;
    } catch (e) { broken = true; console.info(`bbops live: depths are only kept in memory (${e.message || e.name})`); }
  }));
}

// The depths of one film. about: everything that makes a depth another one besides the picture, as text.
export function film(name, about) {
  if (films.has(about)) return films.get(about);
  const it = { name, key: '', count: 0, bytes: 0 };
  it.ready = (async () => {
    it.key = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(about)))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
    try { const t = (await base()).transaction('films'), f = await reply(t.objectStore('films').get(it.key)); if (f) { it.count = f.count; it.bytes = f.bytes; } } catch { /* then there is only the memory */ }
  })();
  // The depth of this picture (an ArrayBuffer), or null.
  it.get = async (print) => {
    await it.ready;
    const id = it.key + ' ' + print, at = recent.get(id) || queue.get(id)?.bytes;
    if (at) { remember(id, at); return at; }
    if (broken) return null;
    const now = round;
    try { const got = await reply((await base()).transaction('depths').objectStore('depths').get([it.key, print])); if (!got || now !== round) return null; remember(id, got); return got; } catch { return null; }
  };
  // Keep one. Gives a promise when so much waits for the storage that a render had better wait too.
  it.put = (print, bytes) => {
    const id = it.key + ' ' + print;
    remember(id, bytes);
    if (broken || queue.has(id)) return null;
    queue.set(id, { film: it, print, bytes }); waiting += bytes.byteLength;
    if (waiting > LIMITS.waiting) return flush();
    timer ||= setTimeout(flush, 500);
    return null;
  };
  films.set(about, it);
  return it;
}

// Everything that waits is in the storage when this is done.
export const depthsKept = () => flush();
// What is in the storage: { count, bytes, films }.
export async function depthFiles() {
  const all = await reply((await base()).transaction('films').objectStore('films').getAll());
  return { films: all.length, count: all.reduce((n, f) => n + f.count, 0), bytes: all.reduce((n, f) => n + f.bytes, 0) };
}
// Throw all of it away, here and in the other frames of this page.
export async function removeDepths() {
  forget(); news?.postMessage('gone');
  await writing;
  const t = (await base()).transaction(['depths', 'films'], 'readwrite'), done = ended(t);
  t.objectStore('depths').clear(); t.objectStore('films').clear();
  await done;
}
