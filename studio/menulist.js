// bbops live studio: the choices of a Menu as blocks (runtime/src/graph/menu.js).
//
// The heads stand beside each other with what folds out below them. A block can be dragged to another place, "+" adds
// one, and the block that is open says its name and where it goes: a scene, a link or nothing. It is the same list as
// the text of the node, which is folded in below it, for pasting and for who would rather type.

import { MOST_ITEMS, itemsOf, safeLink, sceneOf, targetOf, textOf, treeOf } from '../runtime/src/graph/menu.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const open = new Map(); // node id > [head, item or -1]: the block that is open

// io: id; get() and put(text, start, finished); start() the number that is chosen first; scenes() the names it can go to
// (menu.js) or null; free() the title of a Scenes that nothing picks yet, or null; connect() wires it.
export function menuList(io) {
  const host = el('div', { className: 'menulist' });
  let tree = treeOf(io.get());
  const flat = () => tree.flatMap((h) => [h, ...h.items]);
  const at = () => { const o = open.get(io.id), h = o && tree[o[0]]; return h ? (o[1] < 0 ? h : h.items[o[1]]) || null : null; };
  const say = (one) => { const h = tree.findIndex((x) => x === one || x.items.includes(one)); if (h < 0) open.delete(io.id); else open.set(io.id, [h, tree[h] === one ? -1 : tree[h].items.indexOf(one)]); };
  // A change: first is the block that is chosen at the start, so it stays that one when the others move.
  function change(work, finished = true) {
    const first = flat()[io.start()] || null, was = at();
    const now = work(was);
    if (now !== undefined) say(now); else if (was) say(was);
    const n = flat().indexOf(first);
    io.put(textOf(tree), first ? n : io.start(), finished);
    if (finished) draw();
  }
  const where = (q) => {
    const t = targetOf(q.to);
    if (t.kind === 'nothing') return '';
    if (t.kind === 'link') return '↗ ' + t.name.replace(/^https?:\/\/(www\.)?/, '');
    const names = io.scenes(), k = sceneOf(t.name, names);
    return '→ ' + (k >= 0 ? names[k] || `scene ${k}` : t.name);
  };
  const isWrong = (q) => { const t = targetOf(q.to); return !q.items?.length && (t.kind === 'scene' ? sceneOf(t.name, io.scenes()) < 0 : t.kind === 'link' && !safeLink(t.name)); };

  function block(q, h, i) {
    const now = at() === q, head = i < 0, goes = head && q.items.length ? '' : where(q), first = flat()[io.start()] === q;
    const b = el('button', { type: 'button', className: `mblock${head ? ' mhead' : ''}${now ? ' on' : ''}${isWrong(q) ? ' wrong' : ''}`, title: `${q.label}${goes ? '  ' + goes : ''}${first ? '  (chosen at the start)' : ''}. Drag it, or Alt and an arrow key, to move it` },
      el('span', { textContent: q.label }), ...(first ? [el('i')] : []), ...(goes ? [el('small', { textContent: goes })] : []));
    b.setAttribute('aria-pressed', String(now));
    b.dataset.at = `${h} ${i}`;
    b.onclick = () => { if (b.moved) return; if (now) open.delete(io.id); else open.set(io.id, [h, i]); draw(); };
    b.onkeydown = (e) => {
      const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!e.altKey || !go) return;
      e.preventDefault(); e.stopPropagation();
      const list = head ? tree : tree[h].items, to = (head ? h : i) + (go[0] || (head ? 0 : go[1]));
      if (!head && go[0]) { if (!tree[h + go[0]]) return; change(() => { tree[h].items.splice(i, 1); tree[h + go[0]].items.push(q); return q; }); } else {
        if (to < 0 || to >= list.length || (head && !go[0])) return;
        change(() => { list.splice(head ? h : i, 1); list.splice(to, 0, q); return q; });
      }
      host.querySelector('.mblock.on')?.focus();
    };
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) drag(e, b, q); });
    return b;
  }
  // Where a block would land: { list, i, mark: [element, side] }, or null.
  function landing(x, y, q) {
    const over = [...host.querySelectorAll('.mblock')].find((b) => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top - 2 && y <= r.bottom + 2; });
    if (!over) { // below a head: at the end of its list
      const col = [...host.querySelectorAll('.mcol')].find((c) => { const r = c.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
      if (!col) return null;
      const h = +col.dataset.at;
      return q.items?.length || tree[h] === q ? null : { list: tree[h].items, i: tree[h].items.length, mark: [col.lastElementChild, 'top'] };
    }
    const [h, i] = over.dataset.at.split(' ').map(Number), r = over.getBoundingClientRect(), k = (x - r.left) / r.width;
    if (i >= 0) return q.items?.length || tree[h] === q ? null : { list: tree[h].items, i: i + (y > r.top + r.height / 2 ? 1 : 0), mark: [over, y > r.top + r.height / 2 ? 'bottom' : 'top'] };
    if (tree[h] === q) return null;
    if (q.items?.length || k < 0.3 || k > 0.7) return { list: tree, i: h + (k > 0.5 ? 1 : 0), mark: [over, k > 0.5 ? 'right' : 'left'] };
    return { list: tree[h].items, i: 0, mark: [over, 'bottom'] };
  }
  function drag(e, b, q) {
    const x = e.clientX, y = e.clientY;
    let to = null, ghost = null;
    const clear = () => { for (const m of host.querySelectorAll('[data-mark]')) delete m.dataset.mark; };
    b.setPointerCapture(e.pointerId); b.moved = false;
    b.onpointermove = (m) => {
      if (!ghost) {
        if (Math.hypot(m.clientX - x, m.clientY - y) < 5) return;
        b.moved = true; ghost = b.cloneNode(true); ghost.classList.add('mghost'); ghost.style.width = b.offsetWidth + 'px'; b.ownerDocument.body.append(ghost); b.classList.add('lifted');
      }
      ghost.style.left = m.clientX + 8 + 'px'; ghost.style.top = m.clientY + 6 + 'px';
      clear(); to = landing(m.clientX, m.clientY, q);
      if (to) to.mark[0].dataset.mark = to.mark[1];
    };
    const end = (keep) => {
      b.onpointermove = b.onpointerup = b.onpointercancel = null; ghost?.remove(); b.classList.remove('lifted'); clear();
      if (!keep || !to) { setTimeout(() => { b.moved = false; }); return; }
      change(() => {
        const from = tree.includes(q) ? tree : tree.find((h) => h.items.includes(q)).items, was = from.indexOf(q);
        from.splice(was, 1);
        const one = to.list === tree ? Object.assign(q, { items: q.items || [] }) : q;
        if (to.list !== tree) delete one.items;
        to.list.splice(to.i - (from === to.list && was < to.i ? 1 : 0), 0, one);
        return one;
      });
    };
    b.onpointerup = () => end(true); b.onpointercancel = () => end(false);
  }
  const plus = (title, work) => el('button', { type: 'button', className: 'styleadd', textContent: '+', title, ariaLabel: title, disabled: flat().length >= MOST_ITEMS,
    onclick: () => { change(work); const f = host.querySelector('.medit input'); f?.focus(); f?.select(); } });

  function editor(q) {
    const box = el('div', { className: 'styleedit medit' }), row = (name, help, ...kids) => el('div', { className: 'param line' }, el('label', { textContent: name, title: help }), ...kids);
    const name = el('input', { type: 'text', value: q.label, spellcheck: false, ariaLabel: 'Name' });
    name.oninput = () => { q.label = name.value; host.querySelector('.mblock.on span').textContent = name.value; };
    name.onchange = () => change(() => q);
    name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
    box.append(row('name', 'the word on the page', name));
    if (q.items?.length) box.append(el('p', { className: 'hint', textContent: `A click folds out the ${q.items.length === 1 ? 'choice' : q.items.length + ' choices'} below it.` }));
    else {
      const t = targetOf(q.to), names = io.scenes();
      const kind = (k, say, to, help) => el('button', { type: 'button', className: t.kind === k ? 'on' : '', textContent: say, title: help, onclick: () => { if (t.kind !== k) change(() => { q.to = to; return q; }); if (k === 'link') host.querySelector('.mlink')?.focus(); } });
      box.append(row('goes to', 'what happens when it is chosen', el('div', { className: 'seg wide' }, kind('scene', 'Scene', `scene ${names?.find(Boolean) || 0}`, 'a scene of the Scenes, or a state of the Director, that "scene" is wired to'),
        kind('link', 'Link', 'https://', 'a page: an address, a file of your own site such as about.html, or mailto:'), kind('nothing', 'Nothing', '', 'only the numbers change, for an effect'))));
      if (t.kind === 'scene' && names) {
        const k = sceneOf(t.name, names), pick = el('select', { ariaLabel: 'Scene' }, ...(k < 0 ? [el('option', { value: '', textContent: `${t.name} (not there)` })] : []), ...names.map((s, i) => el('option', { value: s || String(i), textContent: s ? s : `scene ${i}` })));
        pick.value = k < 0 ? '' : names[k] || String(k);
        pick.onchange = () => change(() => { q.to = 'scene ' + pick.value; return q; });
        box.append(row('scene', 'which one', pick));
      } else if (t.kind === 'scene') {
        const free = io.free();
        box.append(el('p', { className: 'hint', textContent: free ? 'The menu is not connected to scenes yet.' : 'The scenes come from a Scenes node: add one, and wire "scene" of this Menu into its "pick".' }));
        if (free) box.append(el('div', { className: 'buttons' }, el('button', { type: 'button', textContent: `Connect to ${free}`, onclick: io.connect })));
      } else if (t.kind === 'link') {
        const address = el('input', { type: 'text', className: 'mlink', value: t.name, spellcheck: false, placeholder: 'https://…', ariaLabel: 'Address' });
        address.onchange = () => change(() => { q.to = address.value.trim() || 'https://'; return q; });
        address.onkeydown = (e) => { if (e.key === 'Enter') address.blur(); };
        box.append(row('address', 'in the studio a click opens it in a new tab, on your page it is an ordinary link', address));
        if (!safeLink(t.name)) box.append(el('p', { className: 'hint warn', textContent: 'This is no address yet.' }));
      }
    }
    const first = flat()[io.start()] === q, n = flat().indexOf(q);
    box.append(el('div', { className: 'buttons' }, ...(q.items?.length ? [] : [el('button', { type: 'button', textContent: first ? 'Chosen at the start ✓' : 'Choose at the start', title: 'The choice that is chosen when the page opens', onclick: () => { io.put(textOf(tree), first ? -1 : n, true); draw(); } })]),
      el('button', { type: 'button', className: 'mdrop', textContent: 'Remove', onclick: () => change(() => { const list = tree.includes(q) ? tree : tree.find((h) => h.items.includes(q)).items; list.splice(list.indexOf(q), 1); return null; }) })));
    return box;
  }
  let asText = false;
  function draw() {
    const now = at(), cols = el('div', { className: 'mcols' });
    tree.forEach((h, i) => {
      const col = el('div', { className: 'mcol' }, block(h, i, -1), ...h.items.map((q, j) => block(q, i, j)), plus(`A choice below ${h.label}`, () => { const one = { label: 'New', to: '' }; h.items.push(one); return one; }));
      col.dataset.at = i; cols.append(col);
    });
    cols.append(plus('A head', () => { const one = { label: 'New', to: '', items: [] }; tree.push(one); return one; }));
    const text = el('textarea', { value: textOf(tree), spellcheck: false, rows: Math.min(12, flat().length + 1), ariaLabel: 'The choices as text' });
    text.onchange = () => { tree = treeOf(text.value); io.put(text.value, Math.min(io.start(), itemsOf(text.value).length - 1), true); draw(); };
    const fold = el('details', { className: 'mtext', open: asText }, el('summary', { textContent: 'as text', title: 'One choice a line, what folds out further in, and behind " > " where it goes: "Smoke > scene 1", "Shop > https://…"' }), el('div', { className: 'textbox' }, text));
    fold.ontoggle = () => { asText = fold.open; };
    host.replaceChildren(cols, ...(now ? [editor(now)] : []), fold);
  }
  draw();
  return host;
}
