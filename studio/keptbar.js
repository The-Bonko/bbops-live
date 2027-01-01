// bbops live studio — the bar of kept versions: it says when this browser could not keep the canvas (keep.js), and lists
// the versions it kept, to go back to one. A version opens as the studio opens: the page is loaded again on it, and what
// was open stays one of the versions. (In studio.js until 30 Dec 2026.)
//
//   createKeptBar({ S, $, el, keep, setDoc, save })   keep() gives the store of keep.js (made after this bar)
//     -> { restoreKept, keepSaid, drawKept, markKept, offerKept }
export function createKeptBar({ S, $, el, keep: store, setDoc, save }) {
  const keep = { restore: (id) => store().restore(id), versions: () => store().versions(), get trouble() { return store().trouble; } };
  async function restoreKept(id) { try { setDoc(await keep.restore(id)); location.reload(); } catch (e) { keepSaid('Could not open that version: ' + e.message); } }
  function keepSaid(why) { S.keepTrouble = why; if (why || !$('keepbar').hidden) drawKept(!!S.keptOpen); }
  const whenKept = (t) => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const sizeKept = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' kB');
  async function drawKept(list, why = '') {
    const bar = $('keepbar'), out = [];
    S.keptOpen = list;
    if (S.keepTrouble) out.push(el('span', { textContent: S.keepTrouble }), el('button', { type: 'button', className: 'go', textContent: 'Save the file', title: 'Save the project as a file on your computer (Ctrl+S)', onclick: () => save(false) }));
    if (list) {
      const versions = await keep.versions();
      out.push(el('span', { textContent: why || (versions.length ? 'Versions kept in this browser:' : 'This browser has kept no version yet.') }));
      for (const v of versions) {
        out.push(el('button', {
          type: 'button', className: v.open ? 'on' : '', disabled: v.open, textContent: `${whenKept(v.at)} · ${v.comps} comp${v.comps === 1 ? '' : 's'} · ${sizeKept(v.size)}`,
          title: v.open ? 'This is what is open now' : 'Open this version. What is open now stays one of the versions',
          onclick: () => restoreKept(v.id),
        }));
      }
    }
    if (!out.length) { bar.hidden = true; return; }
    out.push(el('button', { type: 'button', textContent: '✕', title: 'Close', onclick: () => { S.keptOpen = false; bar.hidden = true; } }));
    bar.classList.toggle('wrong', !!S.keepTrouble);
    bar.replaceChildren(...out); bar.hidden = false;
  }
  // On open: the bar when the last time could not keep everything. When the version of this same work kept just before
  // the one that opened had more comps (comps may have been lost), only a quiet dot on More and on its Versions item:
  // the list opens from there. Once that list was opened for this version, the dot does not come back for it.
  function markKept(on, seen = false) {
    S.keptMore = on || (seen ? false : S.keptMore);
    if (seen && S.keptOpenId) { try { localStorage.setItem('bbops-live-studio:kept-seen', String(S.keptOpenId)); } catch { /* */ } }
    for (const b of [$('g-kept'), $('d-file').querySelector('.dropbtn')]) b.classList.toggle('keptmore', !!S.keptMore);
    $('g-kept').title = S.keptMore ? 'An earlier version of this work has more comps than the one that opened: open the list to go back to it' : 'Versions this browser kept of the canvas: go back to one';
  }
  async function offerKept() {
    const versions = await keep.versions(), now = versions.find((v) => v.open);
    if (keep.trouble && keep.trouble !== 'now') { drawKept(true, 'Last time this browser could not keep everything. Versions kept:'); return; }
    if (!now?.doc) return; // (versions of a studio from before works were told apart, or of nothing in particular)
    if (now.doc !== S.doc) setDoc(now.doc); // (the canvas that opened is that version)
    const before = versions.find((v) => !v.open && v.at <= now.at && v.doc === now.doc);
    let seen = ''; try { seen = localStorage.getItem('bbops-live-studio:kept-seen') || ''; } catch { /* */ }
    S.keptOpenId = now.id;
    if (before && before.comps > now.comps && seen !== String(now.id)) markKept(true);
  }
  return { restoreKept, keepSaid, drawKept, markKept, offerKept };
}
