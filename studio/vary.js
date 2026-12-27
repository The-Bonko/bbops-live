// bbops live studio — Vary in the parameters panel, and the seed of the project.
//
// A node that is there more than once (its block is in a Layout more than once) shows its copies at the top of its
// panel (copyRows in studio.js). Under "All" stands what makes them differ by a rule: a box per slider, with the rule
// (runtime/src/graph/vary.js). A drag reaches every copy in the running picture at once.

import { onMenu, showMenu } from './menu.js';
import { isLocal, localName, readFile } from '../runtime/src/core/files.js';
import { FOLLOWS, canFollow, canVary, freshVary, seedsIn, setVary, variedValue, varyOf } from '../runtime/src/graph/vary.js';

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// A photo or a film of a list, small: the first picture of a film, with its name when you point at it.
const isFile = (p) => !!p.file;
const nameOf = (src) => (isLocal(src) ? localName(src) : src.startsWith('data:') ? 'a photo inside the project' : src);
function thumb(p, src) {
  if (!/video/.test(p.file)) return el('img', { src, alt: '', draggable: false });
  const v = el('video', { muted: true, preload: 'auto' });
  readFile(src).then((blob) => { const url = URL.createObjectURL(blob); v.onloadeddata = () => { v.currentTime = Math.min(0.5, v.duration / 2 || 0); }; v.onseeked = v.onerror = () => URL.revokeObjectURL(url); v.src = url; }, () => v.classList.add('gone'));
  return v;
}
const HOW = { random: ['Random', 'Another number for every copy, or another one of the list'], order: ['In order', 'From the first copy to the last, or the list one after another'],
  size: ['Size', 'It follows how large the mask is now: the smallest gets "from", the largest "to"'], field: ['Field', 'It follows how hard the Layout pushes there (Motion)'], age: ['Age', 'It follows how far the mask is on its way through the picture, while the Layout flows. A list goes along: 0, 1, 1, 0 comes up, stays and goes'] };

// io: { valueRow, toHex, fromHex, seed(): the seed of the project, graph(): the graph of this level,
//       files(accept) lets you choose files, gives their texts,
//       live(k, i, v) a value of copy i into the running picture (false: it has to be built again), rebuild(), done() undo and saving, redraw() }
export function varyRows({ node, many, list, value, io }) {
  const host = el('div', { className: 'varies' }), can = list.filter(([, p]) => canVary(p)), word = ([k, p]) => p.label || k;
  const send = (k, p) => {
    if (FOLLOWS.includes(varyOf(node, k).how)) { io.rebuild(); return; } // (the running picture works these out by itself)
    const spec = varyOf(node, k), all = Array.from({ length: many }, (_, i) => [i + 1, node.copies?.[i + 1]?.[k] ?? variedValue(spec, p, i, many, io.seed())]);
    if (!all.every(([i, v]) => io.live(k, i, v))) io.rebuild();
  };
  const choose = (k, p, put, at) => io.files(p.file).then((l) => { if (l.length) put(l); }, (e) => { at.after(el('p', { className: 'nodehelp', textContent: `This file could not be used: ${e.message || e}` })); });
  for (const [k, p] of can) {
    const spec = varyOf(node, k); if (!spec) continue;
    const put = (more) => { Object.assign(spec, more); send(k, p); }, set = (more) => { put(more); io.done(); io.redraw(); };
    // The menu of one colour or photo of the list: a right click never takes it away by itself.
    const swatchMenu = (name, i, colour = false) => {
      const move = (d) => { const l = [...spec.list]; [l[i], l[i + d]] = [l[i + d], l[i]]; set({ list: l }); };
      return { head: name, items: [
        { label: 'Move earlier', run: () => move(-1), off: i === 0 },
        { label: 'Move later', run: () => move(1), off: i === spec.list.length - 1 },
        ...(colour ? [{ label: 'Another like it', run: () => set({ list: [...spec.list.slice(0, i + 1), spec.list[i], ...spec.list.slice(i + 1)] }) }] : []),
        { sep: true },
        { label: 'Take it away', title: spec.list.length > 1 ? '' : 'The list keeps one at least', run: () => set({ list: spec.list.filter((_, j) => j !== i) }), off: spec.list.length < 2 },
      ] };
    };
    const box = el('div', { className: 'varybox' }); box.dataset.vary = k;
    const how = el('select', { className: 'vhow', title: HOW[spec.how]?.[1] || '' }, ...Object.entries(HOW).filter(([h]) => !FOLLOWS.includes(h) || canFollow(p)).map(([h, [text, title]]) => el('option', { value: h, textContent: text, title })));
    how.value = spec.how; how.onchange = () => set({ how: how.value });
    box.append(el('div', { className: 'drow' }, el('b', { textContent: word([k, p]), title: `Every copy has its own "${word([k, p])}". What the slider below says does not count for them` }),
how, spec.how === 'random' ? el('button', { type: 'button', className: 'draw', textContent: 'Another', title: 'Another draw for this slider alone', onclick: () => set({ seed: (+spec.seed || 0) + 100 }) }) : '',
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'All copies follow the slider again', onclick: () => { setVary(node, k, null); io.done(); io.rebuild(); io.redraw(); } })));
    if (isFile(p)) { // photos or films
      const row = el('div', { className: 'vfiles' });
      spec.list.forEach((src, i) => { const f = el('button', { type: 'button', className: 'vfile', title: `${nameOf(src)}\nClick or right click: move it, or take it away` }, thumb(p, src)); onMenu(f, () => swatchMenu(nameOf(src), i)); f.onclick = (e) => { const m = swatchMenu(nameOf(src), i); showMenu(f.ownerDocument, e.clientX, e.clientY, m.items, m); }; row.append(f); });
      row.append(el('button', { type: 'button', className: 'vfile vmore', textContent: '+', title: /video/.test(p.file) ? 'More films: choose as many as you like' : 'More photos: choose as many as you like', onclick: () => choose(k, p, (l) => set({ list: [...spec.list, ...l] }), row) }));
      box.append(row);
    } else if (Array.isArray(p.v)) { // colours
      const row = el('div', { className: 'vinks' });
      spec.list.forEach((c, i) => {
        const ink = el('input', { type: 'color', value: typeof c === 'string' ? c : io.toHex(c), title: 'Right click: move it, another like it, or take it away' });
        ink.oninput = () => put({ list: spec.list.map((x, j) => (j === i ? io.fromHex(ink.value).map((v) => +v.toFixed(4)) : x)) }); ink.onchange = () => io.done();
        onMenu(ink, () => swatchMenu(typeof c === 'string' ? c : io.toHex(c), i, true));
        row.append(ink);
      });
      row.append(el('button', { type: 'button', className: 'vmore', textContent: '+', title: 'Another colour', onclick: () => set({ list: [...spec.list, spec.list[spec.list.length - 1]] }) }));
      box.append(row);
    } else if (p.choice) {
      box.append(el('div', { className: 'seg vwords' }, ...p.choice.map((c) => { const on = spec.list.includes(c); return el('button', { type: 'button', className: on ? 'on' : '', textContent: c, onclick: () => { if (!on || spec.list.length > 1) set({ list: p.choice.filter((x) => (x === c ? !on : spec.list.includes(x))) }); } }); })));
    } else if (spec.list) {
      const field = el('input', { type: 'text', spellcheck: false, value: spec.list.join(', '), title: 'With a comma between two' });
      field.onchange = () => { const words = field.value.split(',').map((x) => x.trim()).filter(Boolean), n = typeof p.v === 'number' ? words.map(Number).filter(Number.isFinite) : words; if (n.length) set({ list: n }); else field.value = spec.list.join(', '); };
      box.append(el('div', { className: 'param line' }, el('label', { textContent: 'list' }), field));
    } else {
      const [lo, hi] = node.ranges?.[k] || p.soft || [p.min ?? 0, p.max ?? 1];
      box.append(el('div', { className: 'pgroup dpair' }, ...['from', 'to'].map((q) => io.valueRow({ name: q, help: FOLLOWS.includes(spec.how) ? (q === 'from' ? 'where that is lowest' : 'where that is highest') : spec.how === 'order' ? (q === 'from' ? 'the first copy' : 'the last copy') : (q === 'from' ? 'the lowest it gets' : 'the highest it gets'),
        value: +spec[q], base: +spec[q], range: [Math.min(lo, spec[q]), Math.max(hi, spec[q])], step: p.step, put: (v) => put({ [q]: +(+v).toFixed(4) }), done: io.done }))));
    }
    host.append(box);
  }
  const left = can.filter(([k]) => !varyOf(node, k));
  if (left.length) {
    const more = el('select', { className: 'copyadd varyadd', title: 'Vary: this slider is another number, colour or word in every copy, by a rule' }, el('option', { value: '', textContent: 'Let every copy differ in…' }), ...left.map((x) => el('option', { value: x[0], textContent: word(x) })));
    more.onchange = () => { const k = more.value, p = left.find((x) => x[0] === k)[1], begin = (spec) => { setVary(node, k, spec); io.done(); io.rebuild(); io.redraw(); };
      if (isFile(p)) { more.value = ''; choose(k, p, (list) => begin({ how: 'order', list, seed: 1 }), more); } else begin(freshVary(p, value(k, p), seedsIn(io.graph()))); };
    host.append(more);
  }
  return host;
}

// The seed of the project, in the bar under the picture: another draw, the one before, and one that is another at every opening.
// io: { get(): { seed, fresh }, put(seed, fresh), done() }
export function createSeed(host, io) {
  const past = [];
  const go = (seed, keep = true) => { if (keep) past.push(io.get().seed || 0); io.put(seed, io.get().fresh); draw(); };
  const field = el('input', { type: 'number', min: 0, max: 999999, step: 1, title: 'The number of this draw. The same number always gives the same picture; 0 is the project as every node says it' });
  const back = el('button', { type: 'button', textContent: 'Back', title: 'The draw before this one' }), again = el('button', { type: 'button', textContent: 'Another', title: 'Another draw of everything that is left to chance: Vary, and every slider called "seed"' });
  const fresh = el('input', { type: 'checkbox' });
  field.onchange = () => go(+field.value);
  again.onclick = () => go(1 + Math.floor(Math.random() * 9999)); back.onclick = () => { if (past.length) go(past.pop(), false); };
  fresh.onchange = () => { io.put(io.get().seed || 0, fresh.checked); draw(); };
  host.append(el('div', { className: 'seedrow' }, field, again, back), el('label', { className: 'dadd', title: 'A page that shows this project takes another draw every time it opens. The studio and a render keep the number above' }, fresh, 'Another one every time a page opens'));
  function draw() { const now = io.get(); field.value = now.seed || 0; fresh.checked = !!now.fresh; back.disabled = !past.length; host.dispatchEvent(new CustomEvent('seed', { detail: now })); }
  return { draw };
}
