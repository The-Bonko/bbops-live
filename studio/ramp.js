// bbops live studio: the ramp of a Colour ramp node, as a bar to work on.
//
// The node keeps its plain parameters (stops; low, colour1, colour2 ... high;
// at0, at1 ... atHigh; interpolation; ease0, ease1 ...: how each stop goes over
// into the next; and for a Ramp alpha0, alpha1 ... alphaHigh: the coverage);
// this is another way to write them, so saving, undo and
// the sliders all keep working. The bar shows what the kernel will do. Click
// the bar to add a stop, drag a stop to move it, drag it away from the bar (or
// press ×) to take it out. Every stop moves freely; before the
// first and after the last one the colour holds.

import { PRESETS } from './ramps.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const hex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
const unhex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map((x) => +x.toFixed(4)); };
const asColour = (v) => (typeof v === 'string' ? unhex(v) : v);
const most = (def) => +def.params.stops.choice.at(-1); // the most stops this node takes
const EASES = ['auto', 'linear', 'smooth', 'ease in', 'ease out', 'constant'];

const picked = new Map(); // node id -> the stop that is picked, kept while the panel is drawn again

// The stops of a node, in order: [{ at, c, a, ease }].
export function readStops(node, def) {
  const v = (k) => node.params?.[k] ?? def.params[k].v;
  const n = Math.min(most(def), Math.max(2, +v('stops') || 2));
  const ease = (i) => (def.params['ease' + i] ? v('ease' + i) : 'auto'); // how stop i goes over into the next
  const alpha = (i) => (def.params['alpha' + i] ? +v('alpha' + i) : 1);
  const place = (k) => Math.min(1, Math.max(0, +v(k)));
  const list = [{ at: place('at0'), c: asColour(v('low')), a: alpha(0), ease: ease(0) }];
  let last = list[0].at;
  for (let i = 1; i <= n - 2; i++) { last = Math.max(last, Math.min(1, +v('at' + i))); list.push({ at: last, c: asColour(v('colour' + i)), a: alpha(i), ease: ease(i) }); }
  list.push({ at: Math.max(last, place('atHigh')), c: asColour(v('high')), a: alpha('High'), ease: 'auto' });
  return list;
}
// The colour at t with its alpha as the fourth number, as the kernel works it out.
export function colourAt(list, t, mode) {
  const full = (s) => [...s.c, s.a ?? 1];
  let col = full(list[0]), last = list[0].at;
  for (let i = 1; i < list.length; i++) {
    let f = Math.min(1, Math.max(0, (t - last) / Math.max(list[i].at - last, 0.0001)));
    const own = list[i - 1].ease, m = own && own !== 'auto' ? own : mode;
    if (m === 'smooth') f = f * f * (3 - 2 * f); else if (m === 'ease in') f *= f; else if (m === 'ease out') f *= 2 - f; else if (m === 'constant') f = f >= 1 ? 1 : 0;
    col = col.map((x, k) => x + (full(list[i])[k] - x) * f);
    last = list[i].at;
  }
  return col;
}

// The same ramp with n stops. More: the widest gaps are split, in the colour they have there. Fewer: the
// stops that are missed least go first. So the ramp keeps its look as well as n stops can.
function resize(list, n, mode) {
  list = list.map((s) => ({ ...s }));
  while (list.length < n) {
    let w = 1;
    for (let i = 2; i < list.length; i++) if (list[i].at - list[i - 1].at > list[w].at - list[w - 1].at + 1e-6) w = i;
    const at = (list[w].at + list[w - 1].at) / 2, [r, g, b, a] = colourAt(list, at, mode).map((x) => +x.toFixed(4));
    list.splice(w, 0, { at, c: [r, g, b], a, ease: list[w - 1].ease });
  }
  while (list.length > n) {
    let w = 1, least = Infinity;
    for (let i = 1; i < list.length - 1; i++) {
      const span = list[i + 1].at - list[i - 1].at, without = colourAt(list.filter((_, j) => j !== i), list[i].at, mode);
      const missed = span * [...list[i].c, list[i].a].reduce((m, x, k) => m + Math.abs(x - without[k]), 0);
      if (missed < least) { least = missed; w = i; }
    }
    list.splice(w, 1);
  }
  return list;
}

// The same ramp the other way round. Each stretch keeps its way to the next; "ease in" becomes "ease out".
function reverse(list, mode) {
  const way = (i) => (list[i].ease && list[i].ease !== 'auto' ? list[i].ease : mode), n = list.length - 1;
  return list.map((s, i) => {
    if (i === 0) return { ...s, at: 1 - s.at, ease: 'auto' };
    const w = way(i - 1), ease = { 'ease in': 'ease out', 'ease out': 'ease in' }[w] || list[i - 1].ease;
    // A constant stretch holds the colour of its first stop, so that is the one to start from now.
    const held = w === 'constant' && (i === n || way(i) === 'constant') ? list[i - 1] : s;
    return { at: 1 - s.at, c: held.c, a: held.a, ease };
  }).reverse();
}
const SVG = (d) => '<svg viewBox="0 0 24 24">' + d + '</svg>';
const TOOLS = {
  reverse: SVG('<path d="M4 9h15M15 5l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>'),
  even: SVG('<path d="M4 5v14M12 5v14M20 5v14M6.5 12h3M14.5 12h3"/>'),
  presets: SVG('<rect x="4" y="4.5" width="16" height="4" rx="1"/><rect x="4" y="10" width="16" height="4" rx="1" fill="currentColor"/><rect x="4" y="15.5" width="16" height="4" rx="1"/>'),
};

// api: { id, node, def, put(patch): write parameters that are live, rebuild(): the
// number of stops changed, done(): a change is finished (for undo),
// resized(): the editor got higher or lower }
export function createRamp(api) {
  const { id, node, def } = api, MAX = most(def);
  node.params ||= {};
  // A Ramp that gives Mono shows and keeps grey stops: the brightness is what comes out.
  const mono = () => !!def.params.output && (node.params.output ?? def.params.output.v) === 'mono';
  const grey = (c) => { const g = +(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]).toFixed(4); return [g, g, g]; }; // (Rec. 709, as everywhere: runtime/src/core/colour.js)
  const seen = (c) => (mono() ? grey(c) : c);
  const here = () => api.now?.() || node; // with keys: the stops as they are at this time
  let holding = false; // a stop is being dragged
  let list = readStops(here(), def), sel = Math.min(picked.get(id) ?? 0, list.length - 1);
  const mode = () => node.params.interpolation ?? def.params.interpolation?.v ?? 'linear';
  const bar = el('canvas', { className: 'rampbar', width: 512, height: 1, title: list.length < MAX ? 'Click to add a stop here' : MAX + ' stops is the most' });
  // A Ramp that gives one number is a curve: what comes out (up) for what goes in (along).
  const curve = el('canvas', { className: 'rampcurve', width: 512, height: 128, hidden: true, title: 'What comes out (up) for what goes in (along)' });
  const track = el('div', { className: 'ramptrack' });
  const colour = el('input', { type: 'color' });
  const pos = el('input', { type: 'number', min: 0, max: 1, step: 0.01, title: 'Where this stop sits, from 0 to 1' });
  const alpha = el('input', { type: 'number', min: 0, max: 1, step: 0.05, title: 'The coverage of this stop: 1 covers, 0 is see-through' });
  const clear = () => !!def.params.alpha0 && !mono(); // does a stop have an alpha?
  const remove = el('button', { type: 'button', textContent: '×', title: 'Remove this stop (or drag it away from the bar)', ariaLabel: 'Remove this stop' });
  // The presets, as strips of what they look like, in groups by what they are for.
  const presets = el('button', { type: 'button', innerHTML: TOOLS.presets, title: 'Presets: ramps to start from', ariaLabel: 'Presets' });
  const shelf = el('div', { className: 'rampshelf', hidden: true });
  const stripOf = (stops) => {
    const s = stops.map(([at, c, a = 1, ease = 'auto']) => ({ at, c: unhex(c), a, ease }));
    const strip = el('canvas', { width: 96, height: 1 }); draw(strip, s, 'linear');
    return el('button', { type: 'button', onclick: () => { list = s.map((x) => ({ ...x })); sel = 0; picked.set(id, 0); write(); api.rebuild(); } }, strip);
  };
  presets.onclick = () => {
    if (!shelf.children.length) for (const [group, all] of Object.entries(PRESETS)) {
      const fits = Object.entries(all).filter(([, s]) => s.length <= MAX && (clear() || s.every((x) => (x[2] ?? 1) === 1)));
      shelf.append(el('h4', { textContent: group }), el('div', {}, ...fits.map(([name, s]) => { const b = stripOf(s); b.append(el('span', { textContent: name })); b.title = name; return b; })));
    }
    shelf.hidden = !shelf.hidden; presets.classList.toggle('on', !shelf.hidden); api.resized?.();
  };
  const ease = el('select', { title: 'How this stop goes over into the next one; "auto" follows "interpolation" of the node' },
    ...EASES.map((k) => el('option', { value: k, textContent: k })));
  const swap = el('button', { type: 'button', innerHTML: TOOLS.reverse, title: 'Reverse: left becomes right', ariaLabel: 'Reverse the ramp' });
  const even = el('button', { type: 'button', innerHTML: TOOLS.even, title: 'Spread the stops evenly between the first and the last', ariaLabel: 'Spread the stops evenly' });
  swap.onclick = () => { list = reverse(list, mode()); sel = list.length - 1 - sel; write(); api.rebuild(); };
  even.onclick = () => { const a = list[0].at, w = list.at(-1).at - a; list.forEach((s, i) => { s.at = a + w * i / (list.length - 1); }); write(); paint(); api.done(); };
  const root = el('div', { className: 'ramp' }, el('div', { className: 'ramptools' }, swap, even, presets), shelf, curve, bar, track, el('div', { className: 'ramprow' }, colour, el('label', { textContent: 'at' }, pos), el('label', { textContent: 'alpha', hidden: !clear() }, alpha)),
    el('div', { className: 'ramprow two' }, el('label', { textContent: 'to next' }, ease), remove));

  // Write the list back into the parameters. Says whether the number of stops changed.
  function write() {
    const patch = { low: list[0].c, high: list.at(-1).c };
    list.slice(1, -1).forEach((s, i) => { patch['colour' + (i + 1)] = s.c; patch['at' + (i + 1)] = +s.at.toFixed(4); });
    const count = String(list.length);
    if (def.params.alpha0) list.forEach((s, i) => { patch['alpha' + (i === list.length - 1 ? 'High' : i)] = +(s.a ?? 1).toFixed(4); });
    let changed = (node.params.stops ?? def.params.stops.v) !== count;
    node.params.stops = count;
    // The places of the two ends. An older Colour ramp has them at 0 and 1 until one is moved.
    const a0 = +list[0].at.toFixed(4), a1 = +list.at(-1).at.toFixed(4);
    if (def.params.ends) {
      const free = a0 !== 0 || a1 !== 1 ? 'free' : 'fixed';
      if ((node.params.ends ?? 'fixed') !== free) { changed = true; node.params.ends = free; }
      if (free === 'free') { patch.at0 = a0; patch.atHigh = a1; }
    } else { patch.at0 = a0; patch.atHigh = a1; }
    // The way to the next stop is a choice, built into the kernel: it travels with its stop.
    for (let i = 0; i < MAX - 1 && def.params['ease' + i]; i++) {
      const e = i < list.length - 1 ? list[i].ease || 'auto' : 'auto';
      if ((node.params['ease' + i] ?? 'auto') !== e) { changed = true; if (e === 'auto') delete node.params['ease' + i]; else node.params['ease' + i] = e; }
    }
    api.put(patch, changed);
    return changed;
  }
  function draw(on, stops, m) {
    const g = on.getContext('2d');
    g.clearRect(0, 0, on.width, 1);
    for (let x = 0; x < on.width; x++) { const c = colourAt(stops, (x + 0.5) / on.width, m); g.globalAlpha = clear() ? Math.min(1, Math.max(0, c[3])) : 1; g.fillStyle = hex(seen(c.slice(0, 3))); g.fillRect(x, 0, 1, 1); }
  }
  function drawCurve() {
    curve.hidden = !mono();
    if (curve.hidden) return;
    const g = curve.getContext('2d'), w = curve.width, h = curve.height, pad = 6, y = (v) => pad + (1 - Math.min(1, Math.max(0, v))) * (h - 2 * pad);
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ffffff22'; g.lineWidth = 1;
    for (const v of [0, 0.5, 1]) { g.beginPath(); g.moveTo(0, y(v) + 0.5); g.lineTo(w, y(v) + 0.5); g.stroke(); }
    g.strokeStyle = '#ddff75'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x <= w; x += 2) { const v = grey(colourAt(list, x / w, mode()).slice(0, 3))[0]; if (x) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); }
    g.stroke();
  }
  function paint() {
    draw(bar, list, mode());
    drawCurve();
    track.replaceChildren(...list.map((s, i) => {
      const dot = el('button', { type: 'button', className: 'rampstop' + (i === sel ? ' on' : ''), title: 'Drag to move, drag away to remove' });
      dot.style.left = s.at * 100 + '%'; dot.style.background = hex(seen(s.c));
      dot.onpointerdown = (e) => grab(e, i);
      return dot;
    }));
    colour.value = hex(seen(list[sel].c));
    pos.value = +list[sel].at.toFixed(3);
    alpha.value = +(list[sel].a ?? 1).toFixed(3);
    remove.disabled = list.length <= 2;
    ease.value = list[sel].ease || 'auto';
    ease.disabled = sel === list.length - 1 || !def.params.ease0;
    picked.set(id, sel);
  }
  function grab(e, i) {
    if (e.button !== 0) return;
    e.preventDefault();
    sel = i; paint();
    holding = true;
    const stop = list[i], r = track.getBoundingClientRect();
    let moved = false, away = false, built = false; // built: the kernels no longer fit the list
    const move = (m) => {
      moved = true;
      away = list.length > 2 && Math.abs(m.clientY - (r.top + r.height / 2)) > 36;
      stop.at = Math.min(1, Math.max(0, (m.clientX - r.left) / r.width));
      // Keep the stops in order: the one that is dragged passes its neighbours.
      list.sort((a, b) => a.at - b.at);
      sel = list.indexOf(stop);
      if (write()) built = true;
      paint();
      track.children[sel]?.classList.toggle('away', away);
    };
    const up = () => {
      holding = false;
      if (away) { drop(stop); return; }
      if (built) api.rebuild(); else if (moved) api.done();
    };
    api.hold(e, track, move, up);
  }
  function drop(stop) {
    const i = list.indexOf(stop);
    if (i < 0 || list.length <= 2) return;
    list.splice(i, 1); sel = Math.min(i, list.length - 1);
    picked.set(id, sel); write(); api.rebuild();
  }
  bar.onclick = (e) => {
    if (list.length >= MAX) return;
    const r = bar.getBoundingClientRect(), at = Math.min(0.999, Math.max(0.001, (e.clientX - r.left) / r.width));
    const [cr, cg, cb, a] = colourAt(list, at, mode()).map((x) => +x.toFixed(4)), c = [cr, cg, cb];
    const i = list.findIndex((s) => s.at > at);
    const at0 = i < 0 ? list.length : i;
    list.splice(at0, 0, { at, c, a, ease: list[at0 - 1]?.ease || 'auto' }); // both halves keep the way the stretch had
    sel = list.findIndex((s) => s.at === at);
    picked.set(id, sel); write(); api.rebuild();
  };
  colour.oninput = () => { list[sel].c = seen(unhex(colour.value)); write(); paint(); };
  colour.onchange = () => api.done();
  pos.onchange = () => {
    const v = parseFloat(pos.value), stop = list[sel];
    if (!Number.isFinite(v)) { paint(); return; }
    stop.at = Math.min(1, Math.max(0, v));
    list.sort((a, b) => a.at - b.at);
    sel = list.indexOf(stop);
    if (write()) api.rebuild(); else { paint(); api.done(); }
  };
  alpha.oninput = () => { const v = parseFloat(alpha.value); if (!Number.isFinite(v)) return; list[sel].a = Math.min(1, Math.max(0, v)); const typed = alpha.value; write(); paint(); alpha.value = typed; };
  alpha.onchange = () => { paint(); api.done(); };
  remove.onclick = () => drop(list[sel]);
  ease.onchange = () => { list[sel].ease = ease.value; write(); api.rebuild(); };
  paint();
  // A number of a stop was changed outside the bar (the Numbers of the panel).
  root.refresh = () => { if (holding) return; list = readStops(here(), def); sel = Math.min(sel, list.length - 1); paint(); };
  // The number of stops, from a slider: while it is dragged every number starts from the same ramp.
  let from = null;
  root.setCount = (n) => { from ||= list; list = resize(from, n, mode()); sel = Math.min(sel, list.length - 1); write(); paint(); };
  return root;
}
