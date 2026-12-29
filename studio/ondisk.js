// bbops live studio — the open file, when something else changes it: an agent, a text editor, a second studio.
//
// The studio looks at the file on disk once a second. A change is taken over at once, as one step to undo, while the
// view and the selection stay. With work in the studio that is not saved it asks first: nothing is thrown away unasked,
// and after "Take the file" Ctrl+Z gives your own version back. Only for a file that was opened or dropped in a browser
// that gives a handle to it (Chrome, Edge); elsewhere nothing happens.
//
//   const follow = createFollow({ host, handle, ready, dirty, take });
//   follow.opened(file)   this is what was read from the disk or written to it (a File): from here on it counts
//   follow.refused(save)  Save was refused because the file changed on disk meanwhile: ask, and save again or take it
//   take(preset, asked)   puts it in the studio

// A file by its address on the server of the studio, for a studio that was not given a file by hand: an agent writes a
// graph in a folder of this checkout, and the studio opened with ?follow=/out/piece/work.live.json shows it and keeps up.
// It stands in for the handle a browser gives: getFile() asks the server for the file (its "lastModified" is worked out from
// the text, so every change is seen), and Save sends the text back (serve.py /file: only from this computer, only over a
// .json that is there already). Only an address on this same server.
export function addressHandle(address) {
  const url = new URL(address, location.href);
  if (url.origin !== location.origin || !/\.json$/i.test(url.pathname)) throw new Error('?follow= takes the address of a .json file on this server, such as /out/piece/work.live.json');
  const name = decodeURIComponent(url.pathname.split('/').pop());
  const mark = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
  // base: the sum of the text the studio has as its own (opened, taken over or saved). Save sends it, and the server
  // refuses (409) when the file is other than that now: an agent wrote it in the second before. keepOther: Save anyway,
  // and the server keeps the other version beside the file first.
  // (SHA-256 of the UTF-8 of the text; where the browser has no crypto.subtle, no base is sent and Save writes as before)
  let base = null;
  const sum = async (t) => { try { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join(''); } catch { return null; } };
  const handle = {
    kind: 'file', name, address: url.pathname, keepOther: false,
    accept(t) { base = sum(String(t)); },
    async getFile() { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(`${url.pathname} is not there (${r.status})`); const t = await r.text(); return new File([t], name, { lastModified: mark(t) }); },
    async createWritable() {
      let text = '';
      return { write: async (t) => { text = String(t); }, close: async () => {
        const keep = handle.keepOther; handle.keepOther = false;
        const r = await fetch('/file', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: decodeURIComponent(url.pathname), text, base: await base, keep }) });
        const got = await r.json().catch(() => null);
        if (r.status === 409) throw Object.assign(new Error(got?.error || `${name} changed on disk since you opened it`), { changed: true });
        if (!r.ok) throw new Error(got?.error || `the server did not take it (${r.status}); it has to be serve.py of this checkout, on this computer`);
        base = sum(text);
        if (got?.kept) handle.kept = got.kept;
      } };
    },
  };
  return handle;
}

const EVERY = 1000, LATE = 4; // LATE: so many looks in a row that it is no JSON, before that is said (a file can be half written)
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function createFollow({ host, handle, ready, dirty, take }) {
  let of = null, stamp = '', text = '', broken = 0, looking = false, off = 0;
  const stampOf = (f) => `${f.lastModified} ${f.size}`;
  const hide = () => { host.hidden = true; host.replaceChildren(); };
  function tell(message, buttons = [], wrong = false) {
    clearTimeout(off);
    host.classList.toggle('wrong', wrong);
    host.replaceChildren(el('span', { textContent: message }), ...buttons.map(([textContent, title, onclick, className = '']) => el('button', { type: 'button', textContent, title, className, onclick: () => { hide(); onclick(); } })));
    host.hidden = false;
    if (!buttons.length && !wrong) off = setTimeout(hide, 5000);
  }
  async function opened(file, own = true) { hide(); of = handle(); broken = 0; stamp = file ? stampOf(file) : ''; if (own && file) { text = await file.text(); of?.accept?.(text); } }
  function put(p, name, t = text) {
    try { take(p); handle()?.accept?.(t); tell(`${name} changed, and the studio took it over. Ctrl+Z goes back.`); } catch (e) { tell(`${name} changed, but it cannot be used: ${e.message}`, [], true); }
  }
  // Save was refused: the file changed on disk in the second before (an agent wrote it). Nothing is lost either way.
  async function refused(saveAgain) {
    const h = handle(); if (!h) return;
    let p = null, now = '';
    try { now = await (await h.getFile()).text(); p = JSON.parse(now); } catch {}
    tell(`${h.name} changed on disk just before you saved (an agent, or another studio). Nothing was written.`, [
      ...(p ? [['Take the file', 'Your version stays one step back: Ctrl+Z', () => { text = now; put(p, h.name, now); }, 'go']] : []),
      ['Save mine', 'Writes your version; the other one is kept beside the file first', () => { h.keepOther = true; saveAgain(); }]], true);
  }
  async function look() {
    const h = handle();
    if (!h) { of = null; if (!host.hidden) hide(); return; }
    if (looking || !ready()) return;
    looking = true;
    try {
      const file = await h.getFile();
      if (h !== handle()) return;
      if (h !== of) { await opened(file); return; } // a file nobody told about: from now on
      if (stampOf(file) === stamp) return;
      const now = await file.text(), at = stampOf(file);
      if (now === text) { stamp = at; return; } // written again, the same
      let p; try { p = JSON.parse(now); } catch (e) { if (++broken === LATE) tell(`${h.name} changed, but it is not JSON now: ${e.message}`, [], true); return; }
      stamp = at; text = now; broken = 0;
      if (!dirty()) put(p, h.name);
      else tell(`${h.name} changed on disk, and you have work here that is not saved.`, [
        ['Take the file', 'Your version stays one step back: Ctrl+Z', () => put(p, h.name, now), 'go'],
        ['Keep mine', 'The studio stays as it is. Save writes yours, and keeps the other version beside the file first', () => { h.keepOther = true; }]]);
    } catch { /* moved, or being written: the next look */ } finally { looking = false; }
  }
  setInterval(look, EVERY);
  return { opened, look, refused };
}
