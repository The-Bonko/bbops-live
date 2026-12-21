// bbops live studio — the open file, when something else changes it: an agent, a text editor, a second studio.
//
// The studio looks at the file on disk once a second. A change is taken over at once, as one step to undo, while the
// view and the selection stay. With work in the studio that is not saved it asks first: nothing is thrown away unasked,
// and after "Take the file" Ctrl+Z gives your own version back. Only for a file that was opened or dropped in a browser
// that gives a handle to it (Chrome, Edge); elsewhere nothing happens.
//
//   const follow = createFollow({ host, handle, ready, dirty, take });
//   follow.opened(file)   this is what was read from the disk or written to it (a File): from here on it counts
//   take(preset, asked)   puts it in the studio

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
  async function opened(file, own = true) { hide(); of = handle(); broken = 0; stamp = file ? stampOf(file) : ''; if (own && file) text = await file.text(); }
  function put(p, name) {
    try { take(p); tell(`${name} changed, and the studio took it over. Ctrl+Z goes back.`); } catch (e) { tell(`${name} changed, but it cannot be used: ${e.message}`, [], true); }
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
        ['Take the file', 'Your version stays one step back: Ctrl+Z', () => put(p, h.name), 'go'],
        ['Keep mine', 'The studio stays as it is. Save writes it over the file', () => {}]]);
    } catch { /* moved, or being written: the next look */ } finally { looking = false; }
  }
  setInterval(look, EVERY);
  return { opened, look };
}
