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
// A click adds behind the selected node (what "fits after" it comes wired to it), a drag adds where you drop it (on a
// wire: in between).

import { catalogue, search, TOPICS } from '../runtime/src/graph/catalogue.js';
import { iconOf } from './icons.js';

const KEY = 'bbops-live-studio:library', ALL = 'Everything', ROW = 4, FEW = 6; // ROW: pictures beside each other under a node; FEW: whole graphs under a search
// The node whose icon stands for a place.
const FACE = { Text: 'text', Noise: 'noise', Patterns: 'tiles', Motion: 'lfo', Particles: 'scatter', 'Water and smoke': 'smoke', '3D': 'pattern3d', Light: 'light', 'Film and camera': 'camerain', Interaction: 'pointer', Recipes: 'subnet' };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const tone = (group) => 'g-' + group.toLowerCase().replace(/\s+/g, '-');

export function createLibrary({ host, thumbs, editor, back, onOpen, ask, starts = () => [] }) {
  let place = ''; // '': the start, a topic, or ALL; kept in this browser
  try { const kept = JSON.parse(localStorage.getItem(KEY))?.place; if (kept === ALL || Object.hasOwn(TOPICS, kept)) place = kept; } catch { /* none kept */ }
  const tops = {}; // how far each place was scrolled, to come back to
  let asked = ''; // the search before this letter
  let asking = false; // Ctrl+Enter: answers, also when the search has something
  let topics = false; // the list of topics is open under the crumbs
  const opened = new Set(); // the nodes of which all pictures are shown
  let all = [], pool = {}, byId = new Map(), rows = [], pick = -1, ghost = null, fits = '';

  const field = el('input', { type: 'text', spellcheck: false, ariaLabel: 'Search the library' });
  const crumbs = el('nav', { className: 'lcrumbs', ariaLabel: 'Where you are in the library' });
  const list = el('div', { className: 'llist' }), about = el('div', { className: 'labout' });
  host.append(field, crumbs, list, about);

  function read() {
    pool = Object.fromEntries(editor()?.stock() || []);
    all = catalogue(pool, [], Object.keys(pool).length ? starts() : []); byId = new Map(all.map((e) => [e.id, e]));
  }
  const inPlace = (e) => !place || place === ALL || e.topics.includes(place);
  const nodes = (ids) => ids.map((id) => byId.get(id)).filter(Boolean);

  // ---- the parts: a row, a small picture, a tile of a place
  const picOf = (e) => { const p = el('b', { className: 'lpic', innerHTML: iconOf(e.chain ? e.types[0] : e.type) || '<i></i>' }); p.dataset.pic = e.id; return p; };
  function rowOf(e, { why = '', next = false } = {}) {
    const fav = editor().isFav(e.type), d = pool[e.type];
    const main = el('button', { type: 'button', className: 'lmain', title: e.help }, picOf(e),
      el('span', {}, el('b', { textContent: e.title }), el('small', { textContent: why || (e.kind === 'choice' ? Object.keys(e.params).map((k) => d.params[k].label || k).join() : e.help) })));
    const row = el('div', { className: `lrow ${tone(e.group)}${why ? ' deep' : ''}${next ? ' next' : ''}` }, main);
    if (e.kind === 'node') row.append(el('button', { type: 'button', className: 'lstar' + (fav ? ' on' : ''), textContent: fav ? '★' : '☆', title: fav ? 'Take out of the favourites' : 'Keep in the favourites', onclick: () => { editor().toggleFav(e.type); fill(); } }));
    row.dataset.id = e.id;
    row.onpointerenter = () => { if (!ghost) tell(e); };
    grip(main, e, next);
    return row;
  }
  function tileOf(e, name = e.name) {
    const t = el('button', { type: 'button', className: `ltile ${tone(e.group)}`, title: e.title + (e.help ? ': ' + e.help : '') }, picOf(e), el('span', { textContent: name }));
    t.dataset.id = e.id;
    t.onpointerenter = () => { if (!ghost) tell(e); };
    grip(t, e);
    return t;
  }
  const head = (title) => el('h3', { textContent: title });
  const strip = (...tiles) => el('div', { className: 'lstrip' }, ...tiles);

  // ---- the three things the list can be
  function start() {
    const out = [], next = editor().follows?.(), after = next ? nodes(next.ids) : [];
    if (after.length) out.push(head('Fits after ' + next.title), ...after.map((e) => rowOf(e, { next: true })));
    const favs = nodes(editor().favourites()), recent = nodes(editor().recent()).filter((e) => !favs.includes(e)).slice(0, ROW);
    if (favs.length) out.push(head('Favourites'), strip(...favs.map((e) => tileOf(e))));
    if (recent.length) out.push(head('Recent'), strip(...recent.map((e) => tileOf(e))));
    out.push(head('Browse'), topicList());
    return out;
  }
  function topicList() {
    const word = (name, icon, count) => {
      const t = el('button', { type: 'button', className: 'lplace' + (name === place ? ' on' : ''), title: `${count} nodes`, onclick: () => goTo(name) }, el('i', { innerHTML: icon || '' }), name);
      t.dataset.place = name; return t;
    };
    const count = (f) => all.filter((e) => e.kind === 'node' && f(e)).length;
    return el('div', { className: 'lplaces' }, ...Object.keys(TOPICS).filter((t) => all.some((e) => e.topics.includes(t))).map((t) => word(t, iconOf(FACE[t]), count((e) => e.topics.includes(t)))), word(ALL, '', count(() => true)));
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
    const whole = place === ALL ? [] : all.filter((e) => e.kind === 'recipe' && inPlace(e));
    if (whole.length) out.push(head('Recipes'), ...whole.map((e) => rowOf(e)));
    return out;
  }
  function found(q) {
    const hits = (entries) => {
      const got = search(entries, pool, q), whole = got.filter((h) => h.entry.chain), parts = got.filter((h) => !h.entry.chain);
      if (!parts.length) return []; // only whole graphs answer it: that is a question, and Ask shows those with a film
      return [...parts.map(({ entry, why }) => rowOf(entry, { why })), ...(whole.length ? [head('Recipes and examples'), ...whole.slice(0, FEW).map(({ entry }) => rowOf(entry))] : [])];
    }, here = hits(all.filter(inPlace));
    if (here.length || !place || place === ALL) return here;
    // Nothing in this place: look everywhere, and say so, rather than show an empty list.
    const far = hits(all);
    return far.length ? [head(`Not in ${place}, but elsewhere`), ...far] : [];
  }

  // The line at the bottom: what the entry under the cursor is, in full.
  function tell(e) {
    if (e?.chain) { about.replaceChildren(el('b', { textContent: e.title }), el('p', { textContent: e.help }), el('small', { textContent: e.types.filter((t) => t !== 'output').map((t) => pool[t]?.title || t).join(', ') })); return; }
    const d = e && pool[e.type];
    if (!d) { about.replaceChildren(el('p', { textContent: list.querySelector('.ask') ? 'Enter shows where the first answer goes, and Enter again puts it there.' : 'Click to add, or drag to a place in the graph.' })); return; }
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
      if (!e || pic.querySelector('img') || pool[e.type]?.saved || !pool[e.type]?.params) continue;
      const src = thumbs.of(e);
      if (src) pic.replaceChildren(el('img', { src, alt: '' }));
    }
  }

  function mark() { rows.forEach((r, i) => { r.classList.toggle('on', i === pick); if (i === pick) r.scrollIntoView({ block: 'nearest' }); }); tell(byId.get(rows[pick]?.dataset.id)); }
  const nextKey = () => { const n = editor()?.follows?.(); return n ? n.title + n.ids : ''; };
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
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { pick = Math.min(rows.length - 1, Math.max(0, pick + (e.key === 'ArrowDown' ? 1 : -1))); mark(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !asking) question();
    else if (e.key === 'Enter') { if (rows[pick]) put(byId.get(rows[pick].dataset.id)); else if (list.querySelector('.ask')) ask.first(); }
    else if (e.key === 'Escape') { if (field.value) clear(); else if (topics) { topics = false; fill(); } else if (place) goTo(''); else back(); }
    else return;
    e.preventDefault();
  };

  // ---- adding: a click, or a drag to a place in the graph
  const put = (e, at = null, next = false) => (e.chain ? editor()?.addChain(e.chain) : editor()?.add(e.type, e.params, at, next));
  function grip(main, e, next = false) {
    let from = null, dragged = false;
    const drop = () => { from = null; ghost?.remove(); ghost = null; };
    main.onpointerdown = (p) => { if (p.button) return; from = [p.clientX, p.clientY]; dragged = false; main.setPointerCapture(p.pointerId); };
    main.onpointermove = (p) => {
      if (!from || !ghost && Math.hypot(p.clientX - from[0], p.clientY - from[1]) < 6) return;
      if (!ghost) { dragged = true; ghost = el('div', { className: `lghost ${tone(e.group)}`, textContent: e.title }); document.body.append(ghost); }
      ghost.style.transform = `translate(${p.clientX + 10}px, ${p.clientY + 6}px)`;
    };
    main.onpointerup = (p) => { const was = ghost; drop(); if (was && document.elementFromPoint(p.clientX, p.clientY)?.closest('.graph')) put(e, { x: p.clientX, y: p.clientY }); };
    main.onpointercancel = drop;
    main.onclick = () => { if (!dragged) put(e, null, next); dragged = false; };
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
