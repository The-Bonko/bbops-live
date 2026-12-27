// bbops live studio — panels that can be taken off their place: docked (as they come), floating over the work,
// or in a window of their own, for a second screen. The choice and the place are kept per project, in this browser.
//
// A panel keeps its own element all the time, in all three: the code that draws it holds that element and does not
// know where it is. In a window of its own it is moved into that window's page, so the code of such a panel must use
// the document and the window of its own element (ownerDocument) for what it puts on screen or listens to.
//
//   const floats = createFloats({ panels, project: () => name, store: () => UI.floats, keep: keepUI });
//   floats.sync()            after the layout, or another project
//   floats.renamed(was, is)  the project got another name: its panels stay where they are
//
// panels: { id, title, el, window?: true (may go to a window of its own), docked?: () => set its own size again,
//           only?: 'window' (never floats, and its button is drawn by the studio), stays?: true (its window stays open
//           while there is nothing to show, with "empty" said there), empty? }
//
//   floats.find(id)          an element by id in a panel that is in another window
//   floats.isOut(id)         in a window of its own now
//   floats.toggle(id)        to a window of its own, or back

import { quietBrowserMenu } from './menu.js';

const ICONS = {
  float: '<path d="M9 4h11v11H9z"/><path d="M5 9H4v11h11v-1"/>',
  window: '<path d="M13 5h6v6M19 5l-8 8"/><path d="M17 14v5H5V7h5"/>',
  dock: '<path d="M4 5h16v14H4z"/><path d="M10 5v14"/>',
};
const PROJECTS = 40; // as many projects as keep their places; the one used longest ago goes first

export function createFloats({ panels, project, store, keep, changed }) {
  const list = panels.map((p) => ({ ...p, out: null, home: null, tried: false, size: '' }));
  const places = () => store()[project()] || {};
  const place = (p) => places()[p.id] || {};
  const write = (p, more) => {
    const all = store(), name = project(), mine = { ...all[name], [p.id]: { ...all[name]?.[p.id], ...more } };
    delete all[name]; all[name] = mine; // (the last one used is the last in the list)
    for (const old of Object.keys(all).slice(0, -PROJECTS)) delete all[old];
    keep();
  };

  const button = (p, kind, title, act) => {
    const b = p.el.ownerDocument.createElement('button');
    b.type = 'button'; b.className = 'floatbtn'; b.dataset.float = kind; b.title = title; b.ariaLabel = title;
    b.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[kind]}</svg>`;
    b.onclick = (e) => { e.stopPropagation(); act(); };
    return b;
  };
  // The head of a panel: its own, else a small bar of this module. The buttons come before its close button.
  function dress(p, mode) {
    if (p.only) return;
    let head = p.el.querySelector(':scope > .rhead') || p.el.querySelector(':scope > .floatbar');
    if (!head) {
      head = document.createElement('div'); head.className = 'floatbar';
      head.append(Object.assign(document.createElement('b'), { textContent: p.title }));
      p.el.prepend(head);
    }
    let box = head.querySelector(':scope > .floatbtns');
    const now = p.out ? 'window' : mode;
    if (box?.dataset.mode === now) return;
    box?.remove();
    box = document.createElement('span'); box.className = 'floatbtns'; box.dataset.mode = now;
    if (now === 'dock') box.append(button(p, 'float', `Let the ${p.title} panel float over the work`, () => set(p, 'float')));
    else box.append(button(p, 'dock', `Put the ${p.title} panel back in its place`, () => set(p, 'dock')));
    if (p.window && now !== 'window') box.append(button(p, 'window', `Open the ${p.title} panel in a window of its own, for a second screen`, () => { p.tried = false; set(p, 'window'); }));
    const close = head.querySelector(':scope > .rclose');
    if (close) head.insertBefore(box, close); else head.append(box);
  }

  function set(p, mode) {
    const r = p.el.getBoundingClientRect(), at = place(p);
    // The first time it floats beside where it was, a little in, and not higher than it needs.
    if (mode !== 'dock' && at.w === undefined && r.width) {
      const left = r.left + r.width / 2 < innerWidth / 2;
      write(p, { x: Math.round(left ? r.left + 24 : r.right - r.width - 24), y: Math.round(Math.max(60, r.top + 24)), w: Math.round(Math.max(260, r.width)), h: Math.round(Math.min(640, Math.max(240, r.height - 60))) });
    }
    write(p, { mode });
    apply(p);
  }

  function unfloat(p) {
    if (!p.el.classList.contains('floated')) return;
    p.el.classList.remove('floated');
    for (const k of ['left', 'top', 'width', 'height']) p.el.style[k] = '';
    p.docked?.();
  }
  function float(p) {
    const at = place(p), w = Math.min(at.w || 320, innerWidth - 16), h = Math.min(at.h || 520, innerHeight - 16);
    p.el.classList.add('floated');
    Object.assign(p.el.style, {
      width: w + 'px', height: h + 'px',
      left: Math.round(Math.max(8, Math.min(at.x ?? 80, innerWidth - w - 8))) + 'px',
      top: Math.round(Math.max(8, Math.min(at.y ?? 80, innerHeight - h - 8))) + 'px',
    });
    p.size = w + ' ' + h;
  }

  // ---- a window of its own
  function popOut(p) {
    const at = place(p), w = at.w || 360, h = at.h || 640;
    const win = window.open('', 'bbops-panel-' + p.id, `popup=yes,width=${Math.round(w)},height=${Math.round(h)},left=${at.wx ?? screenX + 60},top=${at.wy ?? screenY + 80}`);
    if (!win) return false; // the browser said no (no click behind it): it floats instead
    unfloat(p);
    p.el.style.width = '';
    const doc = win.document;
    doc.head.replaceChildren(Object.assign(doc.createElement('base'), { href: location.href }), Object.assign(doc.createElement('title'), { textContent: `${p.title} · bbops live` }));
    for (const s of document.querySelectorAll('link[rel="stylesheet"], style')) doc.head.append(doc.importNode(s, true));
    doc.body.className = 'floatwin';
    p.home = document.createComment('panel ' + p.id);
    p.el.replaceWith(p.home);
    p.el.classList.add('popped');
    doc.body.replaceChildren(p.el);
    if (p.empty) doc.body.append(Object.assign(doc.createElement('p'), { className: 'floathint', textContent: p.empty }));
    p.out = win;
    quietBrowserMenu(doc); // (no menu of the browser there either, except in a text field: menu.js)
    // Undo, redo, save and pause work from there too.
    win.addEventListener('keydown', (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      if (!(e.key === ' ' || (e.ctrlKey || e.metaKey) && ['z', 'y', 's'].includes(e.key.toLowerCase()))) return;
      const copy = new KeyboardEvent('keydown', { key: e.key, code: e.code, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, bubbles: true, cancelable: true });
      if (!document.body.dispatchEvent(copy)) e.preventDefault();
    });
    // Its close button puts the panel back in its place.
    win.addEventListener('pagehide', () => {
      if (p.out !== win) return;
      comeHome(p);
      write(p, { mode: 'dock' });
      apply(p);
      changed?.(p.id);
    });
    return true;
  }
  function comeHome(p) {
    const win = p.out;
    if (!win) return;
    p.out = null;
    if (!win.closed) write(p, { wx: win.screenX, wy: win.screenY, w: win.innerWidth, h: win.innerHeight });
    p.el.classList.remove('popped');
    p.home.replaceWith(document.adoptNode(p.el));
    p.home = null;
    p.docked?.();
    win.close();
  }

  function apply(p) {
    const mode = place(p).mode || 'dock';
    if (p.el.hidden) p.tried = false;
    const was = !!p.out;
    if (p.out && (mode !== 'window' || p.el.hidden && !p.stays || p.out.closed)) comeHome(p);
    const instead = () => { if (!p.only) float(p); }; // (the browser opens no window without a click)
    if (mode === 'dock') unfloat(p);
    else if (mode === 'float') float(p);
    else if (!p.out && !p.el.hidden) {
      if (!p.tried) { p.tried = true; if (!popOut(p)) instead(); } else instead();
    }
    dress(p, mode);
    if (was !== !!p.out) changed?.(p.id);
  }
  const sync = () => { for (const p of list) apply(p); };

  for (const p of list) {
    // Shown or hidden, or drawn anew with a head without the buttons.
    new MutationObserver((muts) => { if (muts.some((m) => m.type === 'attributes')) apply(p); else dress(p, place(p).mode || 'dock'); })
      .observe(p.el, { childList: true, attributes: true, attributeFilter: ['hidden'] });
    // A floating panel is made larger at its corner: that size is kept.
    new ResizeObserver(() => {
      if (p.out || p.el.hidden || !p.el.classList.contains('floated')) return;
      const w = p.el.offsetWidth, h = p.el.offsetHeight;
      if (w && h && p.size !== w + ' ' + h) { p.size = w + ' ' + h; write(p, { w, h }); }
    }).observe(p.el);
    // Taken by its head.
    let grab = null;
    p.el.addEventListener('pointerdown', (e) => {
      if (p.out || e.button !== 0 || !p.el.classList.contains('floated') || !e.target.closest('.rhead, .floatbar') || e.target.closest('button, input, select')) return;
      const r = p.el.getBoundingClientRect();
      grab = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      p.el.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    p.el.addEventListener('pointermove', (e) => {
      if (!grab) return;
      p.el.style.left = Math.round(Math.max(8 - p.el.offsetWidth + 60, Math.min(e.clientX - grab.dx, innerWidth - 60))) + 'px';
      p.el.style.top = Math.round(Math.max(0, Math.min(e.clientY - grab.dy, innerHeight - 40))) + 'px';
    });
    const drop = () => { if (grab) { grab = null; write(p, { x: parseInt(p.el.style.left, 10), y: parseInt(p.el.style.top, 10) }); } };
    p.el.addEventListener('pointerup', drop); p.el.addEventListener('pointercancel', drop);
  }
  addEventListener('resize', sync);
  addEventListener('pagehide', () => { for (const p of list) if (p.out) { const w = p.out; p.out = null; w.close(); } }); // (the choice stays: a window again next time)

  const by = (id) => list.find((p) => p.id === id);
  return {
    sync,
    find(id) { for (const p of list) if (p.out) { const e = p.el.id === id ? p.el : p.el.querySelector('#' + CSS.escape(id)); if (e) return e; } return null; },
    isOut: (id) => !!by(id)?.out,
    toggle(id) { const p = by(id); p.tried = false; set(p, p.out ? 'dock' : 'window'); },
    renamed(was, now) { const all = store(); if (was !== now && all[was]) { all[now] = all[was]; delete all[was]; keep(); } },
  };
}
