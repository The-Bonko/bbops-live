// bbops live studio — the library: everything there is to add, as a view of the context panel (context.js).
//
// It shows the same catalogue as the palette (Tab), from runtime/src/graph/catalogue.js, as places to go to instead
// of filters to set:
//
//   the start    what fits after the selected node, your favourites, what you used last, and the topics as quiet words
//   a place      the nodes of a topic, each with its presets and kinds as small pictures under it ("Everything" has
//                all nodes, by shelf)
//   a question   a sentence the search has no answer to, or Ctrl+Enter: chains of nodes to place (ask.js)
//   a search     one list; it also looks in the sliders, the choices and the texts. In a place it looks there first
//
//   const library = createLibrary({ host, thumbs, editor, back, onOpen });
//   library.toggle('text')   open it with that search, or close it when it is open and nothing is asked
//   library.show(on)         what the layout says; onOpen asks the layout for it
//   library.draw()           after a change of what can be added (another level of the graph, a saved node)
//   library.follow()         the selection may have changed: what fits after it
//
// The crumbs under the search say where you are, "Start › Noise › blur", and each one jumps back to that step. The
// place opens the list of topics, to go sideways; at the right is the way to what fits after the selected node.
//
// A click only looks: the line at the bottom keeps that entry, with its picture. A double click, Enter or "Add" puts it
// behind the selected node, wired to it when it fits; a drag puts it where you drop it (on a wire: in between).

import { onMenu } from './menu.js';
import { catalogue, search, TOPICS, wordsOf, STOP } from '../runtime/src/graph/catalogue.js';
import { wordScorer } from '../runtime/src/graph/asking.js';
import { iconOf } from './icons.js';
import { shortOf } from './examples.js';
import { DEMOS as PICTURED } from './demos/list.js';

const KEY = 'bbops-live-studio:library', ALL = 'Everything', DEMOS = 'Demos', ROW = 4, FEW = 6; // ROW: pictures beside each other under a node; FEW: whole graphs under a search
// The node whose icon stands for a place.
const FACE = { Text: 'text', Noise: 'noise', Patterns: 'tiles', Motion: 'lfo', Particles: 'scatter', 'Water and smoke': 'smoke', '3D': 'pattern3d', Light: 'light', 'Film and camera': 'camerain', Interaction: 'pointer', Recipes: 'subnet',
  Layout: 'layout', Dynamics: 'pointforce', Cloth: 'cloth', 'Hair and lines': 'hair', Stylize: 'halftone', 'Charts and icons': 'barchart', [DEMOS]: 'scenes' };
const EVERY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>';
// The places to begin from come first: whole demos to open, and recipes.
const FIRST = [DEMOS, 'Recipes'];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const tone = (group) => 'g-' + group.toLowerCase().replace(/\s+/g, '-');

export function createLibrary({ host, thumbs, editor, back, onOpen, ask, starts = () => [], said = () => [], openDemo = null, ontoPart = null }) { // said: what the summary above it offers already (now.js)
  let place = ''; // '': the start, a topic, or ALL; kept in this browser
  try { const kept = JSON.parse(localStorage.getItem(KEY))?.place; if (kept === ALL || kept === DEMOS || Object.hasOwn(TOPICS, kept)) place = kept; } catch { /* none kept */ }
  const tops = {}; // how far each place was scrolled, to come back to
  let asked = ''; // the search before this letter
  let asking = false; // Ctrl+Enter: answers, also when the search has something
  let topics = false; // the list of topics is open under the crumbs
  const opened = new Set(); // the nodes of which all pictures are shown
  let all = [], pool = {}, byId = new Map(), rows = [], pick = -1, ghost = null, fits = '', held = null; // held: { e, next }, what a click chose

  const field = el('input', { type: 'text', spellcheck: false, ariaLabel: 'Search the library' });
  const crumbs = el('nav', { className: 'lcrumbs', ariaLabel: 'Where you are in the library' });
  const list = el('div', { className: 'llist' }), about = el('div', { className: 'labout' });
  host.append(field, crumbs, list, about);

  function read() {
    pool = Object.fromEntries(editor()?.stock() || []);
    all = catalogue(pool, [], Object.keys(pool).length ? starts() : []); byId = new Map(all.map((e) => [e.id, e])); scorers.clear();
  }
  const inPlace = (e) => !place || place === ALL || (place === DEMOS ? e.kind === 'example' : e.topics.includes(place));
  const nodes = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);

  // ---- the parts: a row, a small picture, a tile of a place
  const picOf = (e) => { const p = el('b', { className: 'lpic', innerHTML: iconOf(e.chain ? e.types[0] : e.type) || '<i></i>' }); p.dataset.pic = e.id; return p; };
  function rowOf(e, { why = '', next = false } = {}) {
    const fav = editor().isFav(e.type), d = pool[e.type];
    // Under the name only why it was found. What it does is said once, at the bottom (tell).
    const small = why || (e.kind === 'choice' ? Object.keys(e.params).map((k) => d.params[k].label || k).join() : '');
    const main = el('button', { type: 'button', className: 'lmain' }, picOf(e), el('span', {}, el('b', { textContent: e.kind === 'example' ? shortOf(e.id.replace(/^example\//, '')) : e.title }), ...(small ? [el('small', { textContent: small })] : [])));
    if (e.kind === 'example') main.title = e.title; // (its short name in the row, the sentence on hover and at the bottom)
    const row = el('div', { className: `lrow ${tone(e.group)}${why ? ' deep' : ''}${next ? ' next' : ''}` }, main);
    if (e.kind === 'node') row.append(el('button', { type: 'button', className: 'lstar' + (fav ? ' on' : ''), textContent: fav ? '★' : '☆', title: fav ? 'Take out of the favourites' : 'Keep in the favourites', onclick: () => { editor().toggleFav(e.type); fill(); } }));
    row.dataset.id = e.id;
    onMenu(row, () => menuOf(e));
    row.onpointerenter = () => { if (!ghost) tell(e); };
    row.onpointerleave = rest;
    grip(main, e, next);
    return row;
  }
  // A right click on an entry: what a click, a double click and the star do, said in words (studio/menu.js).
  function menuOf(e) {
    const demo = e.kind === 'example', fav = e.kind === 'node' && editor().isFav(e.type);
    return { head: e.title || e.name, items: [
      { label: 'Show what it is', run: () => tell(e) },
      { sep: true },
      ...(demo ? [{ label: 'Open as project', title: 'Open this example as the project you work on', run: () => put(e), off: !openDemo }]
        : [{ label: 'Add to graph', key: 'Enter', title: 'Behind the selected node, wired to it when it fits', run: () => put(e) }]),
      ...(e.kind === 'node' ? [{ label: fav ? 'Take out of the favourites' : 'Keep as favourite', run: () => { editor().toggleFav(e.type); fill(); } }] : []),
    ] };
  }
  function tileOf(e, name = e.name) {
    const t = el('button', { type: 'button', className: `ltile ${tone(e.group)}` }, picOf(e), el('span', { textContent: name }));
    t.dataset.id = e.id;
    onMenu(t, () => menuOf(e));
    t.onpointerenter = () => { if (!ghost) tell(e); };
    t.onpointerleave = rest;
    grip(t, e);
    return t;
  }
  const head = (title) => el('h3', { textContent: title });
  const strip = (...tiles) => el('div', { className: 'lstrip' }, ...tiles);

  // ---- the three things the list can be
  function start() {
    const out = [], next = editor().follows?.(), above = said(), after = next ? nodes(next.ids.filter((id) => !above.includes(id))) : [];
    if (after.length) out.push(head((above.length ? 'More after ' : 'Fits after ') + next.title), ...after.map((e) => rowOf(e, { next: true })));
    const favs = nodes(editor().favourites()), recent = nodes(editor().recent()).filter((e) => !favs.includes(e)).slice(0, ROW);
    if (favs.length) out.push(head('Favourites'), strip(...favs.map((e) => tileOf(e))));
    if (recent.length) out.push(head('Recent'), strip(...recent.map((e) => tileOf(e))));
    out.push(head('Browse'), topicList());
    if (editor().exportMine) { const mine = all.filter((e) => e.kind === 'node' && pool[e.type]?.saved); out.push(head('My nodes'), ...(mine.length ? [strip(...mine.map((e) => tileOf(e)))] : []), mineRow()); } // (a saved Model with its picture)
    return out;
  }
  // My nodes live in this browser: as a file they go to another one (graph.js, exportMine and importMine).
  let mineSaid = '';
  function mineRow() {
    const n = editor().mineCount(), b = (textContent, title, onclick, disabled = false) => el('button', { type: 'button', className: 'lminebtn', textContent, title, onclick, disabled });
    const exp = () => {
      const a = el('a', { href: URL.createObjectURL(new Blob([editor().exportMine()], { type: 'application/json' })), download: 'my-nodes.json' });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      mineSaid = `${n} node${n === 1 ? '' : 's'} written to my-nodes.json`; fill();
    };
    const imp = () => {
      const i = Object.assign(host.ownerDocument.createElement('input'), { type: 'file', accept: '.json,application/json' });
      i.onchange = async () => {
        try { const { added, same } = editor().importMine(await i.files[0].text()); mineSaid = `${added} added` + (same ? `, ${same} were here already` : ''); }
        catch (e) { mineSaid = 'Could not import: ' + e.message; }
        read(); fill();
      };
      i.click();
    };
    return el('div', { className: 'lmine' }, el('span', { textContent: mineSaid || (n ? `${n} saved in this browser` : 'None saved yet: Save on a subnet or a Model keeps one') }),
      b('Export', 'Write My nodes to a file, to take them to another browser or computer', exp, !n), b('Import', 'Add My nodes from a file', imp));
  }
  function topicList() {
    const word = (name, icon, count) => {
      const t = el('button', { type: 'button', className: 'lplace' + (name === place ? ' on' : ''), title: `${count} nodes`, onclick: () => goTo(name) }, el('i', { innerHTML: icon || '' }), name);
      t.dataset.place = name; return t;
    };
    const count = (f) => all.filter((e) => e.kind === 'node' && f(e)).length, demos = all.filter((e) => e.kind === 'example').length;
    const names = Object.keys(TOPICS).filter((t) => all.some((e) => e.topics.includes(t))).sort((a, b) => (FIRST.includes(b) - FIRST.includes(a)));
    const words = names.map((t) => word(t, iconOf(FACE[t]), count((e) => e.topics.includes(t))));
    if (demos) { const d = word(DEMOS, iconOf(FACE[DEMOS]), demos); d.title = `${demos} demos to open`; words.unshift(d); }
    return el('div', { className: 'lplaces' }, ...words, word(ALL, EVERY, count(() => true)));
  }
  function drawCrumbs(q) {
    const next = editor()?.follows?.(), out = [], step = (textContent, title, onclick, more = '') => out.push(el('button', { type: 'button', className: 'lcrumb' + more, title, onclick }, textContent));
    if (place || q) step('Start', 'Back to the start of the library (Esc)', () => goTo(''));
    if (place) step(place, q ? `Back to all of ${place}` : 'Go to another topic', () => { if (q) clear(); else { topics = !topics; fill(); } }, q ? '' : ' here' + (topics ? ' open' : ''));
    if (q) step(q.length > 18 ? q.slice(0, 16) + '…' : q, asking ? 'Take the question away' : 'Take the search away', clear, ' here word');
    if (out.length && next?.ids.length) out.push(el('span', { className: 'grow' }), el('button', { type: 'button', className: 'lafter', textContent: 'After ' + next.title, title: 'What fits after the selected node', onclick: () => goTo('') }));
    crumbs.hidden = !out.length; crumbs.replaceChildren(...out);
  }
  function inside() {
    const out = [];
    // Demos as pictures with a short name, as the presets of a node: the long title is said on hover.
    if (place === DEMOS) return [strip(...all.filter((e) => e.kind === 'example').map((e) => { const t = tileOf(e, shortOf(e.id.replace(/^example\//, ''))); t.title = e.title; return t; }))];
    for (const [group, entries] of Map.groupBy(all.filter((e) => e.kind === 'node' && inPlace(e)), (e) => (place === ALL ? e.group : ''))) {
      if (group) out.push(head(group));
      for (const e of entries) {
        out.push(rowOf(e));
        if (place === ALL) continue; // the whole list stays a list
        // Presets first: they say most. One line of them, and the rest on request.
        const kids = all.filter((k) => k.type === e.type && k !== e).sort((a, b) => (b.kind === 'preset') - (a.kind === 'preset')), open = opened.has(e.type) || kids.length <= ROW;
        if (!kids.length) continue;
        const tiles = (open ? kids : kids.slice(0, ROW - 1)).map((k) => tileOf(k));
        if (!open) tiles.push(el('button', { type: 'button', className: 'ltile more', title: 'Show all of them', onclick: () => { opened.add(e.type); fill(); } }, el('b', { className: 'lpic', textContent: `+${kids.length - ROW + 1}` }), el('span', { textContent: 'more' })));
        out.push(strip(...tiles));
      }
    }
    const whole = place === ALL ? [] : all.filter((e) => e.kind === 'recipe' && (place === 'Recipes' || inPlace(e)));
    if (whole.length) out.push(head('Recipes'), ...whole.map((e) => rowOf(e)));
    return out;
  }
  // A sentence is also scored word by word (asking.js): the nodes that fit it come after those that have every word,
  // and stand by themselves when they fit it well, with the way to Ask below them.
  const scorers = new Map();
  const scored = (entries, q) => {
    if (wordsOf(q).filter((w) => !STOP.has(w)).length < 2) return [];
    const key = entries.length === all.length ? 'all' : place;
    if (!scorers.has(key)) scorers.set(key, wordScorer(entries, pool));
    return scorers.get(key)(q);
  };
  function found(q) {
    const hits = (entries, demos = false) => {
      const got = search(entries, pool, q), whole = got.filter((h) => h.entry.chain), parts = got.filter((h) => !h.entry.chain);
      const have = new Set(parts.map((h) => h.entry.id));
      parts.push(...scored(entries, q).filter((h) => !have.has(h.entry.id) && h.score >= (parts.length ? 0.35 : 0.6)).slice(0, 8).map((h) => ({ entry: h.entry, why: 'fits the question' })));
      // In Demos the examples are what is asked for: every one that fits, as rows.
      if (demos) return whole.map(({ entry }) => rowOf(entry));
      if (!parts.length) return []; // only whole graphs answer it: that is a question, and Ask shows those with a film
      return [...parts.map(({ entry, why }) => rowOf(entry, { why })), ...(whole.length ? [head('Recipes and examples'), ...whole.slice(0, FEW).map(({ entry }) => rowOf(entry))] : [])];
    }, here = hits(all.filter(inPlace), place === DEMOS);
    if (here.length || !place || place === ALL) return here;
    // Nothing in this place: look everywhere, and say so, rather than show an empty list.
    const far = hits(all);
    return far.length ? [head(`Not in ${place}, but elsewhere`), ...far] : [];
  }

  // The line at the bottom: what the entry under the cursor is, in full.
  const rest = () => { if (!ghost) tell(held?.e || byId.get(rows[pick]?.dataset.id)); };
  function tell(e) {
    const d = e && pool[e.type], src = d?.saved?.picture || (d?.params && !d.saved && !e.chain ? thumbs.of(e) : '');
    const add = e && held?.e.id === e.id ? el('button', { type: 'button', className: 'ladd', textContent: 'Add', title: 'Add it (Enter, or a double click on it)', onclick: () => put(held.e, null, held.next) }) : '';
    words(e, d);
    about.prepend(...[src && el('img', { src, alt: '' }), add].filter(Boolean));
  }
  // Choose one to look at. It stays marked until you choose another one or go somewhere else.
  function hold(e, next) {
    held = e && { e, next };
    for (const x of list.querySelectorAll('.held')) x.classList.remove('held');
    if (!e) return;
    for (const x of list.querySelectorAll('[data-id]')) x.classList.toggle('held', x.dataset.id === e.id);
    tell(e);
  }
  function words(e, d) {
    if (e?.chain) { about.replaceChildren(el('b', { textContent: e.title }), el('p', { textContent: (e.help + (e.kind === 'example' && openDemo ? ' Double click or Enter opens it as a project.' : '')).trim() }), el('small', { textContent: e.types.filter((t) => t !== 'output').map((t) => pool[t]?.title || t).join(', ') })); return; }
    if (!d) { about.replaceChildren(el('p', { textContent: list.querySelector('.ask') ? 'Enter shows where the first answer goes, and Enter again puts it there.' : 'Click to look. Double click, Enter or a drag into the graph adds it.' })); return; }
    const ports = [d.in?.length ? 'in: ' + d.in.map((i) => i.label || i.name).join(', ') : '', d.out?.length ? 'out: ' + d.out.map((o) => { const t = d.outs?.[o]?.type; return o + (typeof t === 'string' ? ` (${t})` : ''); }).join(', ') : ''].filter(Boolean).join(' · ');
    about.replaceChildren(el('b', { textContent: e.title }), el('p', { textContent: e.kind !== 'choice' ? e.help : `${Object.entries(e.params).map(([k, v]) => `${d.params[k].label || k}: ${v}`).join(', ')}. ${e.help}` }), el('small', { textContent: ports }));
  }

  // ---- the pictures: only of what is in view
  const inView = new Set();
  const eye = new IntersectionObserver((seen) => {
    for (const s of seen) if (s.isIntersecting) inView.add(s.target); else inView.delete(s.target);
    pictures();
  }, { root: list });
  function pictures() {
    if (host.hidden) return;
    ask.pictures();
    thumbs.only(new Set([...inView].map((p) => p.dataset.pic)));
    for (const pic of inView) {
      const e = byId.get(pic.dataset.pic);
      if (e?.kind === 'example' && !pic.querySelector('img') && PICTURED.has(e.id.replace(/^example\//, ''))) { // made with the studio (tools/demopics.py), or its icon stays
        const img = el('img', { src: `./demos/${e.id.replace(/^example\//, '')}.webp`, alt: '' }), was = [...pic.childNodes];
        img.onerror = () => pic.replaceChildren(...was); pic.replaceChildren(img); continue;
      }
      const saved = pool[e.type]?.saved;
      if (e && saved?.kind === 'model' && !pic.querySelector('img')) { modelPicture(saved, (src) => { if (src && !pic.querySelector('img')) pic.replaceChildren(el('img', { src, alt: '' })); }); continue; }
      if (!e || pic.querySelector('img') || pool[e.type]?.saved || !pool[e.type]?.params) continue;
      const src = thumbs.of(e);
      if (src) pic.replaceChildren(el('img', { src, alt: '' }));
    }
  }

  // A Model of My nodes: its picture is kept with it (graph.js minePicture). It is made the first time the Model is shown,
  // off screen and before other pictures: the Model by itself on a Volume Surface, live (no cook to wait for).
  const picturing = new Set();
  function modelPicture(saved, done) {
    if (saved.picture) { done(saved.picture); return; }
    if (picturing.has(saved.title)) return;
    picturing.add(saved.title);
    const inner = JSON.parse(JSON.stringify(saved.graph));
    for (const m of Object.values(inner.nodes || {})) if (m.type === 'volumetomesh') m.params = { ...(m.params || {}), bake: 'live' };
    const graph = { format: 2, detail: 'fine', nodes: { n: { type: 'subnet', kind: 'model', ...(saved.space ? { space: saved.space } : null), ...(saved.motion === 'always' ? { motion: 'always' } : null), title: saved.title, params: saved.params || {}, refs: saved.refs || [], graph: inner, x: 0, y: 0 }, vs: { type: 'volumesurface', x: 300, y: 0 }, out: { type: 'output', x: 600, y: 0 } },
      wires: [{ from: ['n', 'volume'], to: ['vs', 'volume'] }, { from: ['vs', 'out'], to: ['out', 'source'] }] };
    thumbs.sheet('mine:' + saved.title, { graph, w: 224, h: 160, frames: 2 }, (src) => { picturing.delete(saved.title); if (src) { editor().minePicture?.(saved.title, src); saved.picture = src; } done(src); });
  }

  function mark() { rows.forEach((r, i) => { r.classList.toggle('on', i === pick); if (i === pick) r.scrollIntoView({ block: 'nearest' }); }); rest(); }
  const nextKey = () => { const n = editor()?.follows?.(); return n ? n.title + n.ids + '|' + said() : ''; };
  function fill(top = false) {
    if (host.hidden) return;
    const q = field.value.trim(), at = list.scrollTop;
    fits = nextKey();
    let shown = !all.length ? [] : q ? (asking ? [] : found(q)) : place ? inside() : start();
    // A sentence nobody can look up is a question. Below a search that did find something stands the way to ask it.
    if (all.length && q && (asking || !shown.length && q.length > 3)) shown = ask.draw(q);
    else { ask.leave(); if (/\S\s+\S/.test(q) && shown.length) shown.push(el('button', { type: 'button', className: 'atext', textContent: 'Ask for a chain of nodes (Ctrl+Enter)', onclick: question })); }
    if (!shown.length) shown = [el('p', { className: 'hint', textContent: !all.length ? 'Nothing can be added here: this network is locked.' : 'Nothing has that name, or says it in its sliders or its description. Try another word.' })];
    field.placeholder = place && place !== ALL ? `Search in ${place}` : 'What do you want to make?';
    drawCrumbs(q);
    if (topics && place && !q) shown.unshift(topicList());
    eye.disconnect(); inView.clear();
    list.replaceChildren(...shown);
    rows = q ? [...list.querySelectorAll('.lrow')] : []; // what the arrow keys walk through
    pick = rows.length ? Math.min(Math.max(pick, 0), rows.length - 1) : -1;
    list.scrollTop = top ? 0 : at;
    if (held && !list.querySelector(`[data-id="${CSS.escape(held.e.id)}"]`)) held = null; else if (held) hold(held.e, held.next);
    for (const p of list.querySelectorAll('[data-pic]')) eye.observe(p);
    mark();
  }
  // A place starts afresh: the search was for where you were.
  function goTo(to) { const back = !to; if (!field.value.trim()) tops[place] = list.scrollTop; place = to; topics = asking = false; field.value = asked = ''; pick = 0; try { localStorage.setItem(KEY, JSON.stringify({ place })); } catch { /* private mode: not kept */ } fill(true); if (back) list.scrollTop = tops[''] || 0; field.focus(); }
  // Without the search, at the point where you were.
  function question() { if (!field.value.trim()) return; asking = true; fill(true); ask.first(); field.focus(); }
  function clear() { asking = false; field.value = asked = ''; pick = 0; fill(true); list.scrollTop = tops[place] || 0; field.focus(); }
  field.oninput = () => { const q = field.value.trim(); if (q && !asked) tops[place] = list.scrollTop; asked = q; pick = 0; topics = asking = false; fill(true); };
  field.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { pick = Math.min(rows.length - 1, Math.max(0, pick + (e.key === 'ArrowDown' ? 1 : -1))); hold(null); mark(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !asking) question();
    else if (e.key === 'Enter') { if (rows[pick]) put(byId.get(rows[pick].dataset.id)); else if (list.querySelector('.ask')) ask.first(); }
    else if (e.key === 'Escape') { if (field.value) clear(); else if (topics) { topics = false; fill(); } else if (place) goTo(''); else back(); }
    else return;
    e.preventDefault();
  };

  // ---- adding: a double click, Enter, the button at the bottom, or a drag to a place in the graph
  // A demo opens as a project of its own; a recipe or a node goes into the graph.
  const put = (e, at = null, next = false) => (e.kind === 'example' && openDemo ? openDemo(e.id) : e.chain ? editor()?.addChain(e.chain) : editor()?.add(e.type, e.params, at, next, !next && !at));
  function grip(main, e, next = false) {
    let from = null, dragged = false;
    const drop = () => { from = null; ghost?.remove(); ghost = null; };
    main.onpointerdown = (p) => { if (p.button) return; from = [p.clientX, p.clientY]; dragged = false; main.setPointerCapture(p.pointerId); };
    main.onpointermove = (p) => {
      if (!from || !ghost && Math.hypot(p.clientX - from[0], p.clientY - from[1]) < 6) return;
      if (!ghost) { dragged = true; ghost = el('div', { className: `lghost ${tone(e.group)}`, textContent: e.title }); main.ownerDocument.body.append(ghost); }
      ghost.style.transform = `translate(${p.clientX + 10}px, ${p.clientY + 6}px)`;
    };
    main.onpointerup = (p) => { const was = ghost; drop(); if (was && main.ownerDocument.elementFromPoint(p.clientX, p.clientY)?.closest('.graph') && !(e.type && !e.chain && ontoPart?.(e, { x: p.clientX, y: p.clientY }))) put(e, { x: p.clientX, y: p.clientY }); };
    main.onpointercancel = drop;
    main.onclick = () => {
      if (dragged) { dragged = false; return; }
      hold(e, next);
      const i = rows.findIndex((r) => r.contains(main)); if (i >= 0) { pick = i; mark(); }
    };
    main.ondblclick = () => put(e, null, next);
    main.onkeydown = (k) => { if (k.key !== 'Enter') return; k.preventDefault(); k.stopPropagation(); put(e, null, next); };
  }

  // ---- open and closed
  function draw() { if (!host.hidden) { read(); fill(); } }
  // Only the start looks along with the selection; a place or a search stays as it is.
  function follow() { if (host.hidden) return; if (list.querySelector('.ask')) ask.follow(); if (nextKey() === fits) return; const q = field.value.trim(); if (place || q) { fits = nextKey(); drawCrumbs(q); } else fill(); }
  function show(on) {
    if (host.hidden === !on) return;
    host.hidden = !on;
    if (on) draw(); else { ask.leave(); eye.disconnect(); inView.clear(); thumbs.only(inView); }
  }
  function toggle(question) {
    const on = host.hidden || !!question;
    if (host.hidden === on) onOpen(on);
    if (!on) { back(); return; }
    if (question) { goTo(''); field.value = asked = question; fill(true); }
    field.focus(); field.select();
  }
  return { draw, fill, show, toggle, pictures, follow, get isOpen() { return !host.hidden; } };
}
