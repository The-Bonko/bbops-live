// bbops live studio — what the studio's own canvas keeps in this browser: the open graph and the project around it.
//
// Both go into one record in IndexedDB, so they never disagree (they were two localStorage items, and when the large
// one did not fit, the other came back alone). IndexedDB has no 5 MB limit. The last five versions stay: a new one is
// made each time the studio opens and every ten minutes of work, in between the newest is written over. Nothing is ever
// deleted because keeping failed: then the studio says so, and what was kept before stays as it was.
//
//   const keep = createKeep({ failed(why), kept() });
//   await keep.ready            the newest version, { canvas, project } or null (also what an older studio kept)
//   keep.put(canvas, project, doc)   keep what is open now (written in the background, the newest call wins); doc names
//                               the work it is of (an example opened, a file), so versions of one work can be told apart
//   await keep.versions()       [{ id, at, comps, size, doc, open }], newest first
//   await keep.restore(id)      make that version the newest again (what is open now stays a version too); its doc
//   keep.trouble                why keeping failed last time in this browser ('' when it did not)

import { openDB } from '../runtime/src/core/idb.js';
import { freeLeftovers } from '../runtime/src/core/simcache.js';

const DB = 'bbops-live-studio-kept', STORE = 'versions', LIMIT = 5, ROUND = 10 * 60e3, SETTLE = 4000;
const OLD = ['bbops-live-studio:canvas', 'bbops-live-studio:project'], TROUBLE = 'bbops-live-studio:keep-failed';

const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const finished = (t) => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('not written')); });

export function createKeep({ failed = () => {}, kept = () => {} } = {}) {
  let db = null, newest = null, mine = null, wanted = null, writing = null, broken = false, openedAt = Infinity;
  let trouble = ''; try { trouble = localStorage.getItem(TROUBLE) || ''; } catch { /* none */ }
  const say = (why) => { const first = !broken; broken = true; try { localStorage.setItem(TROUBLE, why); } catch { /* no storage at all */ } if (first) failed(why); }; // (once, not at every edit)
  const fine = () => { if (broken || trouble) { broken = false; trouble = ''; try { localStorage.removeItem(TROUBLE); } catch { /* */ } kept(); } };

  const open = () => openDB(DB, [[STORE, { keyPath: 'id', autoIncrement: true }]]);
  const store = (mode) => db.transaction(STORE, mode).objectStore(STORE);
  const all = async () => (await done(store('readonly').getAll())).sort((a, b) => a.at - b.at || a.id - b.id);
  const legacy = () => {
    try {
      const canvas = JSON.parse(localStorage.getItem(OLD[0]));
      if (!canvas?.nodes) return null;
      let project = null; try { project = JSON.parse(localStorage.getItem(OLD[1])); } catch { /* */ }
      return { canvas, project };
    } catch { return null; }
  };

  const ready = (async () => {
    try { db = await open(); const list = await all(); newest = list.at(-1) || null; openedAt = Date.now(); }
    catch (e) { db = null; say('Not kept in this browser: ' + (e?.message || e) + '. Save the file.'); }
    if (newest) { try { return JSON.parse(newest.text); } catch { return null; } }
    return legacy(); // what an older studio kept; it moves over with the first version written here
  })();

  async function write() {
    let retried = false;
    while (wanted) {
      const { text, comps, doc } = wanted; wanted = null;
      if (newest?.text === text) continue;
      // Written over: the newest version of this tab, for ten minutes; and the one that was opened, while the studio puts
      // it on the canvas (it adds what a graph lacks). Never when comps are gone, or when it is another work: that is a
      // version of its own.
      const now = Date.now(), fewer = newest && comps < newest.comps, other = newest && (newest.doc || '') !== doc;
      const over = !fewer && !other && newest && (mine !== null ? newest.id === mine && now - newest.made < ROUND : now - openedAt < SETTLE);
      const rec = over ? { ...newest, at: now, text, comps, size: text.length } : { at: now, made: now, text, comps, size: text.length, doc };
      try {
        if (!db) throw new Error('there is no store');
        const t = db.transaction(STORE, 'readwrite'), s = t.objectStore(STORE), id = done(s.put(rec));
        await finished(t);
        rec.id = await id; newest = rec; if (!over || mine === null) mine = rec.id;
        fine();
        try { for (const k of OLD) localStorage.removeItem(k); } catch { /* the copy is in IndexedDB now */ }
        if (!over) await prune();
      } catch (e) {
        const full = e?.name === 'QuotaExceededError' || /quota/i.test(e?.message || '');
        // (a full storage is mostly the copies of a big simulation from an earlier visit: away with them, and once more)
        if (full && !retried) { retried = true; await freeLeftovers(); wanted ||= { text, comps, doc }; continue; }
        say('Not kept in this browser' + (full ? ': the browser has no room for it' : e?.message ? ': ' + e.message : '') + '. Save the file.');
      }
    }
  }
  // Only after a new version is safely written, and only the oldest beyond the five.
  async function prune() {
    try {
      const list = await all();
      if (list.length <= LIMIT) return;
      const t = db.transaction(STORE, 'readwrite'), s = t.objectStore(STORE);
      for (const v of list.slice(0, list.length - LIMIT)) s.delete(v.id);
      await finished(t);
    } catch { /* more than five stay: no harm */ }
  }
  function put(canvas, project, doc = '') {
    let text;
    try { text = JSON.stringify({ canvas, project }); } catch (e) { say('Not kept in this browser: ' + e.message + '. Save the file.'); return; }
    wanted = { text, comps: project?.comps?.length || 1, doc };
    if (!writing) writing = ready.then(write).finally(() => { writing = null; if (wanted) put.again(); });
  }
  put.again = () => { if (!writing) writing = write().finally(() => { writing = null; }); };
  const settled = async () => { while (writing) await writing; };

  return {
    ready, put, settled,
    // What is kept now, once every write has landed: { canvas, project } or null.
    async now() { await ready; await settled(); try { return newest ? JSON.parse(newest.text) : null; } catch { return null; } },
    get trouble() { return broken ? 'now' : trouble; },
    async versions() {
      await ready; await settled();
      if (!db) return [];
      try { return (await all()).reverse().map(({ id, at, comps, size, doc }) => ({ id, at, comps, size, doc: doc || '', open: id === newest?.id })); } catch { return []; }
    },
    // A file was opened (two files of the same name are the same work by name alone): the next write is a version of its
    // own, never over the one of the file that was open before.
    anew() { mine = null; openedAt = -Infinity; },
    // A copy of that version becomes the newest; the one that was open stays among the five.
    async restore(id) {
      await ready; await settled();
      const v = await done(store('readonly').get(id));
      if (!v) throw new Error('that version is gone');
      const now = Date.now(), rec = { at: now, made: now, text: v.text, comps: v.comps, size: v.size, doc: v.doc || '' };
      const t = db.transaction(STORE, 'readwrite'), got = done(t.objectStore(STORE).put(rec));
      await finished(t); rec.id = await got; newest = rec; mine = null;
      await prune();
      return rec.doc;
    },
  };
}
