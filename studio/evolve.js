// bbops live studio — the contact sheet: twelve variants of the node you stand on, to pick from and to breed.
//
// A small panel of its own. It never changes the graph by itself: a variant is only written when you press Use, or kept
// as a state when you press State. The pictures are made off screen (thumbs.sheet), one after the other.
//
//   const evolve = createEvolve({ host, thumbs, io });
//   evolve.open(id)   the sheet of this node (of the level that is open)
//   evolve.close()
//
// io: { subject(id): { node, def, graph, title } | null     the node, its definition and the graph of its level
//       job(id, values): { graph, comps, look, seed } | null  a copy of the project with these values on the node
//       size(): [w, h]                                         the size of a picture
//       frames(): how many steps a picture is on
//       key(): a text that changes when the graph does (the pictures are made again then)
//       seed(): the seed of the project
//       library(): the library of nodes (a Subnet has sliders in the nodes inside it)
//       use(id, changes) writes sliders to the node;  keep(id, changes, name) keeps them as a state (false: it could not)
//       canKeep(id): can this node have states }

import { STRENGTH, breed, changes, createLine, genes, hashOf, readGenome } from '../runtime/src/graph/evolve.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const WORD = { small: 'Small', medium: 'Medium', wild: 'Wild' };
const locked = new Map(); // node -> the sliders that stay (kept while the page is open)
const show = (v) => (Array.isArray(v) ? '#' + v.slice(0, 3).map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('') : typeof v === 'number' ? String(+v.toFixed(3)) : String(v));

export function createEvolve({ host, thumbs, io }) {
  let me = null, turn = 0;
  const pics = new Map(); // picture key -> data address, '' (could not be made) or undefined (waiting)
  const head = el('div', { className: 'evhead' }), crumbs = el('div', { className: 'evcrumbs' }), grid = el('div', { className: 'evgrid' }), foot = el('div', { className: 'evfoot' }), lockBox = el('details', { className: 'evlocks' });
  host.replaceChildren(head, crumbs, grid, foot, lockBox);

  const nodeKey = () => me.path + '/' + me.id;
  const picturesKey = (values) => `${me.sig}|${me.id}|${JSON.stringify(values)}`;
  const strengthOf = () => STRENGTH[me.how];
  const sheetNow = () => { const r = me.line.now; return breed({ genes: me.genes, parents: r.parents, locks: [...me.locks], seed: me.seed, round: me.line.number, draw: r.draw, strength: strengthOf() }); };
  const nowGenome = () => { const s = io.subject(me.id); return s ? readGenome(me.genes, s.node) : null; };

  // Ask for the pictures of a list of genomes, the first ones first.
  function paint(list, imgs) {
    const mine = ++turn, [w, h] = io.size(), frames = io.frames();
    list.forEach((values, i) => {
      const key = picturesKey(values), img = imgs[i];
      const set = (src) => { if (mine !== turn && !img.isConnected) return; pics.set(key, src); img.classList.toggle('none', !src); if (src) img.src = src; img.parentElement?.classList.remove('wait'); };
      if (pics.has(key) && pics.get(key) !== undefined) { set(pics.get(key)); return; }
      const job = io.job(me.id, values);
      if (!job) { set(''); return; }
      pics.set(key, undefined);
      thumbs.sheet(`evolve:${me.serial}:${key}`, { ...job, w, h, frames }, (src) => { if (me && mine === turn) set(src); else pics.delete(key); });
    });
  }

  function draw() {
    if (!me) return;
    const s = io.subject(me.id);
    if (!s) { close(); return; }
    thumbs.drop('evolve:');
    const [w, h] = io.size(), now = nowGenome(), sheet = sheetNow(), parent = me.line.now.parents[0], first = me.line.number > 0;
    host.style.setProperty('--evw', w + 'px'); host.style.setProperty('--evh', h + 'px');
    // The head: the node, how far, and the picture you stand on.
    const ancestor = el('div', { className: 'evparent wait', title: first ? 'The first of the picks of the last round' : 'How the node is now' }, el('img', { alt: '', draggable: false }), el('span', { textContent: first ? 'Parent' : 'Now' }));
    const seg = el('div', { className: 'seg evhow', title: 'How far a slider travels from where it is' }, ...Object.keys(STRENGTH).map((k) => el('button', { type: 'button', className: k === me.how ? 'on' : '', textContent: WORD[k], onclick: () => { me.how = k; me.picked.clear(); draw(); } })));
    head.replaceChildren(ancestor, el('div', { className: 'evtitle' }, el('b', { textContent: 'Variants' }), el('span', { textContent: s.title }), seg),
      el('button', { type: 'button', className: 'close', textContent: '×', title: 'Close the sheet', onclick: close }));
    head.onpointerdown = (e) => drag(e);
    // The rounds: where you started and what you picked on the way. A click goes back there.
    crumbs.replaceChildren(...me.line.rounds.map((r, i) => {
      const b = el('button', { type: 'button', className: 'crumb' + (i === me.line.number ? ' on' : ''), textContent: i ? String(i) : 'Start', title: i ? `Round ${i}: bred from ${r.parents.length === 1 ? 'one pick' : r.parents.length + ' picks'}` : 'The node as it was when you opened this sheet',
        onclick: () => { if (i < me.line.number) { me.line.back(i); me.picked.clear(); draw(); } } });
      b.dataset.round = String(i); return b;
    }), el('span', { className: 'grow' }),
      el('button', { type: 'button', className: 'evtext', textContent: 'Start from now', title: 'The node as it stands now becomes the start of a new line (the locks stay)', onclick: () => { me.line = createLine(nowGenome(), me.seed); me.picked.clear(); draw(); } }));
    // The twelve.
    const tiles = sheet.map((v, i) => {
      const pickedNow = me.picked.has(i), img = el('img', { alt: '', draggable: false });
      const moved = v.moved.map((k) => me.genes.find((g) => g.k === k)?.label || k);
      const t = el('div', { className: 'tile wait' + (pickedNow ? ' picked' : ''), tabIndex: 0, title: v.moved.map((k) => `${me.genes.find((g) => g.k === k)?.label || k}: ${show(parent[k])} → ${show(v.values[k])}`).join('\n') + '\n\nClick: pick it for the next sheet',
        onclick: (e) => { if (e.target.closest('button')) return; me.picked.has(i) ? me.picked.delete(i) : me.picked.add(i); t.classList.toggle('picked', me.picked.has(i)); foot_(); } },
        el('div', { className: 'evpic' }, img, el('em', { textContent: String(i + 1) })),
        el('div', { className: 'evcap' }, el('span', { textContent: moved.slice(0, 3).join(', ') + (moved.length > 3 ? ` +${moved.length - 3}` : '') }),
          el('span', { className: 'evbtns' }, el('button', { type: 'button', className: 'use', textContent: 'Use', title: 'Write this variant to the node', onclick: () => use(i) }),
            io.canKeep(me.id) ? el('button', { type: 'button', className: 'keep', textContent: 'State', title: 'Keep this variant as a state of the node (sliders that are words stay as they are)', onclick: () => keep([i]) }) : '')));
      t.dataset.values = JSON.stringify(v.moved.map((k) => [k, v.values[k]]));
      return t;
    });
    grid.replaceChildren(...tiles);
    foot_();
    // Locks.
    const open = lockBox.open;
    lockBox.replaceChildren(el('summary', { textContent: me.locks.size ? `Sliders that stay (${me.locks.size} of ${me.genes.length})` : `Lock sliders (${me.genes.length} move)`, title: 'A locked slider keeps its value in every variant' }),
      el('div', { className: 'evchips' }, ...me.genes.map((g) => el('button', { type: 'button', className: 'evchip' + (me.locks.has(g.k) ? ' on' : ''), textContent: g.label, title: g.p.help || g.k,
        onclick: () => { me.locks.has(g.k) ? me.locks.delete(g.k) : me.locks.add(g.k); locked.set(nodeKey(), me.locks); me.picked.clear(); draw(); } })),
        el('button', { type: 'button', className: 'evtext', textContent: 'None', onclick: () => { me.locks.clear(); me.picked.clear(); draw(); } }),
        el('button', { type: 'button', className: 'evtext', textContent: 'All', onclick: () => { me.genes.forEach((g) => me.locks.add(g.k)); me.picked.clear(); draw(); } })));
    lockBox.open = open;
    paint([parent, ...sheet.map((v) => v.values)], [ancestor.querySelector('img'), ...tiles.map((t) => t.querySelector('img'))]);
    host.dataset.round = String(me.line.number);
  }

  // The buttons under the sheet follow what is picked.
  function foot_() {
    const n = me.picked.size;
    foot.replaceChildren(
      el('button', { type: 'button', className: 'primary', textContent: n ? `Breed from ${n} pick${n > 1 ? 's' : ''}` : 'Pick one or more', disabled: !n, title: 'The next twelve are made from your picks: one pick is moved a little, two or more are mixed',
        onclick: () => { const sheet = sheetNow(); if (me.line.next([...me.picked].sort((a, b) => a - b).map((i) => sheet[i].values))) { me.picked.clear(); draw(); } } }),
      el('button', { type: 'button', textContent: 'Another 12', title: 'Twelve others from the same parents', onclick: () => { me.line.another(); me.picked.clear(); draw(); } }),
      el('button', { type: 'button', textContent: '‹ Back', disabled: !me.line.number, title: 'Back to the sheet this one was bred from', onclick: () => { me.line.back(); me.picked.clear(); draw(); } }),
      el('span', { className: 'grow' }),
      io.canKeep(me.id) ? el('button', { type: 'button', textContent: n > 1 ? `Keep ${n} as states` : 'Keep as state', disabled: !n, title: 'Every pick becomes a state of the node, to glide between with the slider "state"', onclick: () => keep([...me.picked].sort((a, b) => a - b)) }) : '',
      me.note ? el('span', { className: 'evnote', textContent: me.note }) : '');
  }

  function use(i) {
    const v = sheetNow()[i]; if (!v) return;
    io.use(me.id, changes(v.values, nowGenome()));
    me.line = createLine(nowGenome(), me.seed); me.picked.clear(); me.note = ''; draw();
  }
  function keep(list) {
    const sheet = sheetNow(); let done = 0;
    for (const i of list) { const name = `Variant ${me.line.number ? me.line.number + '.' : ''}${i + 1}`; if (io.keep(me.id, changes(sheet[i].values, nowGenome()), name)) done++; else break; }
    me.note = done === list.length ? '' : done ? `Only ${done} of ${list.length} fit: a node keeps at most 8 states` : 'This could not be kept as a state';
    me.line = createLine(nowGenome(), me.seed); me.picked.clear(); draw();
  }

  // The panel is dragged by its head.
  function drag(e) {
    if (e.button !== 0 || e.target.closest('button')) return;
    const r = host.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top;
    const move = (m) => { host.style.left = Math.max(0, Math.min(innerWidth - 80, m.clientX - x0)) + 'px'; host.style.top = Math.max(0, Math.min(innerHeight - 40, m.clientY - y0)) + 'px'; host.style.right = 'auto'; };
    const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); };
    addEventListener('pointermove', move); addEventListener('pointerup', end);
  }

  let serial = 0;
  function open(id, path = '') {
    const s = io.subject(id); if (!s) return false;
    const list = genes(s.def, s.node, s.graph, id, io.library());
    if (!list.length) return false;
    const start = readGenome(list, s.node), seed = (hashOf(path + '/' + id) ^ (io.seed() || 0)) >>> 0;
    const key = path + '/' + id;
    const locks = new Set([...(locked.get(key) || [])].filter((k) => list.some((g) => g.k === k)));
    locked.set(key, locks);
    me = { id, path, genes: list, seed, line: createLine(start, seed), locks, picked: new Set(), how: me?.how || 'medium', note: '', sig: io.key(), serial: ++serial };
    pics.clear(); host.hidden = false; draw(); return true;
  }
  function close() { if (!me) { host.hidden = true; return; } turn++; thumbs.drop('evolve:'); me = null; host.hidden = true; host.replaceChildren(head, crumbs, grid, foot, lockBox); }

  return {
    open, close,
    get isOpen() { return !!me; },
    get id() { return me?.id || null; },
    // The graph changed (a variant was written, an undo): the pictures are made again, from where the node stands now.
    refresh() { if (!me) return; const s = io.subject(me.id); if (!s) { close(); return; } me.sig = io.key(); if (me.line.number === 0) me.line = createLine(readGenome(me.genes, s.node), me.seed); draw(); },
  };
}
