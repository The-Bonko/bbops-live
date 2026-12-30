// bbops live studio — the one menu of a right click (plan/right-click-27-dec-2026.md).
//
// A right click opens the menu of the thing under the mouse and never does anything by itself. Every menu has the same
// shape: a small head that says what it is for, then its items in the order look, change, structure, delete (a line
// between them), the shortcut beside each item, and what cannot be done now greyed rather than hidden. Escape, a click
// outside or a choice closes it.
//
//   showMenu(doc, x, y, items, { head, foot })
//     items: [{ label, key, run, off, title }] and { sep: true } between groups (a group that ends up empty leaves no line)
//     head:  a short line over the items ("Blur", "3 nodes", "Wire · color")
//     foot:  [{ label, key, run, off, title }] as a row of small buttons under them (the empty graph canvas)
//   closeMenu(), menuOpen()
//   onMenu(target, build)  every menu is opened through this: build(e) gives { items, head, foot } or null (no menu, and the
//                          browser's own stays away too). A long press on a touch screen would be added here, once.
//   quietBrowserMenu(doc)  the menu of the browser never shows, except in a text field (J)

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// Is the user typing into t? A letter shortcut asks this (a slider, a checkbox or a button that has the focus after a
// click does not keep the letters to itself); a key that such a control uses itself (arrows, space, Delete, Tab) asks
// for every INPUT, TEXTAREA and SELECT instead.
export const typing = (t) => !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/^(button|checkbox|radio|range|color|file)$/.test(t.type || '') || !!t.isContentEditable);

let off = null;
export function closeMenu() { off?.(); }
export function menuOpen() { return !!off; }

export function showMenu(doc, x, y, items, { head = '', foot = null } = {}) {
  off?.();
  const list = [];
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { if (list.length && !list[list.length - 1].sep) list.push(it); continue; }
    list.push(it);
  }
  while (list[list.length - 1]?.sep) list.pop();
  if (!list.length && !foot?.length) return null;
  const pick = (it) => () => { if (it.off) return; off?.(); it.run(); };
  const item = (it) => el('button', { type: 'button', className: 'mi', title: it.title || '', disabled: !!it.off, onclick: pick(it) },
    el('span', { textContent: it.label }), it.key ? el('kbd', { textContent: it.key }) : '');
  const box = el('div', { className: 'rowmenu' + (foot?.length && !list.length ? ' footonly' : ''), role: 'menu' },
    ...(head ? [el('h5', { textContent: head })] : []),
    ...list.map((it) => (it.sep ? el('hr') : item(it))),
    ...(foot?.length ? [el('div', { className: 'mfoot' }, ...foot.map((it) => el('button', { type: 'button', className: it.cls || '', title: (it.title || it.label) + (it.key ? ` (${it.key})` : ''), disabled: !!it.off, onclick: pick(it) },
      el('span', { textContent: it.label }), it.key ? el('kbd', { textContent: it.key }) : '')))] : []));
  for (const b of box.querySelectorAll('button')) b.setAttribute('role', 'menuitem');
  const away = (e) => {
    if (e.type === 'keydown') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); off?.(); return; }
      // Up and down walk the items, Enter takes one (the buttons do that themselves when they have the focus).
      const all = [...box.querySelectorAll('button:not(:disabled)')], i = all.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus(); }
      return;
    }
    if (!box.contains(e.target)) off?.();
  };
  const w = doc.defaultView, blur = () => off?.();
  off = () => { off = null; box.remove(); doc.removeEventListener('pointerdown', away, true); doc.removeEventListener('keydown', away, true); w.removeEventListener('blur', blur); w.removeEventListener('resize', blur); };
  doc.body.append(box);
  box.style.left = Math.max(4, Math.min(x, w.innerWidth - box.offsetWidth - 4)) + 'px';
  box.style.top = Math.max(4, Math.min(y, w.innerHeight - box.offsetHeight - 4)) + 'px';
  doc.addEventListener('pointerdown', away, true); doc.addEventListener('keydown', away, true);
  w.addEventListener('blur', blur); w.addEventListener('resize', blur);
  return box;
}

// Every menu of a right click is opened here.
export function onMenu(target, build, { capture = false } = {}) {
  target.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || typing(e.target)) return;
    e.preventDefault();
    const m = build(e);
    if (m) { e.stopPropagation(); showMenu(e.target.ownerDocument || document, e.clientX, e.clientY, m.items || [], m); }
  }, capture);
}

export function quietBrowserMenu(doc) {
  doc.addEventListener('contextmenu', (e) => { if (!typing(e.target)) e.preventDefault(); });
}
