// bbops live studio — the Drive of a slider: the small panel that opens with the ~ beside it.
//
// A Drive is a Modulate node without a node to look at (runtime/src/graph/modulate.js): it is kept at the node
// whose slider it moves. This panel chooses, from top to bottom, what it listens to, what it makes of that, between
// which numbers, and how fast. Below that stands what came in and what went out over the last seconds, and the way it
// goes. What is needed less often is behind "More".

import { token } from './tokens.js';
import { aheadOf, exampleOf } from '../runtime/src/graph/ahead.js';
import { MODULATE, SHAPES, SHAPE_NAMES, SOURCE_NAMES, clockOf, counts, driveAt, isCumulative, driveId, driveOf, everyOf, inSeconds, isMuted, paramOfDrive, setDrive, shapeOf, shifted, startExpression } from '../runtime/src/graph/modulate.js';
import { channelName, channelsOf } from '../runtime/src/graph/conductor.js';
import { EXPR_HELP, driveProblem } from '../runtime/src/graph/expr.js';
import { trackOf } from '../runtime/src/graph/tracks.js';
import { PORT } from '../runtime/src/graph/types.js';
import { SOUND_NODES } from '../runtime/src/graph/audio.js';

const SOUNDING = new Set([...SOUND_NODES].filter((t) => t !== 'spectrum').concat('audioin', 'audiohub')), RANK = (t) => ['audiohub', 'band', 'onset', 'beat', 'sections', 'notes', 'audioin'].indexOf(t);

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const tidy = (n) => +n.toPrecision(4);
const RANGE = ['from', 'to'], TIMING = ['every', 'beats', 'times', 'steps', 'width', 'attack', 'release', 'smooth', 'hold'], MORE = ['threshold', 'bounce', 'phase', 'detail', 'seed', 'window', 'opens', 'closes'];
const SECONDS = 4, IN = '#6fb1ff', OUT = '#7bd88f', AUDIO = '#ff9a3c'; // of the meter, and of a sound
const ANGLE = /^(turn|tilt|roll|direction|angle|pan|yaw|pitch)$/;

// io: { valueRow, editor(), duration(), frame(), say(type, data), changed() undo and saving, rebuild() the kernels,
//       redraw() the panel, level() the graph that is shown, library(), renamed(now, was) a Drive that
//       became a node: what it remembers goes along with the next build, tempo(node) the beats in a minute there }
export function createDrives(io) {
  let open = null; // the slider whose panel is open
  let wave = null; // { canvas, meter, t, d } the preview and the meter on screen
  let more = false; // is what is behind "More" on screen
  const name = (t) => t.drive || driveId(t.flat, t.param); // (another one in a node with states: see states.js)
  const own = (t) => driveId(t.flat, t.param); // the slider itself, whatever its Drive is called now
  const of = (t) => driveOf(t?.node, t?.param);
  // The same Drive in seconds: one that counts in beats takes the tempo of where it is (node: whose slider it moves).
  const real = (d, node = null) => inSeconds(d, io.tempo(node));
  const isOpen = (t) => !!of(t) && open === own(t);

  // A first Drive: there and back over a quarter of the slider, from where it stands. On a slider with keys it
  // swings around them.
  function start(t, p) {
    const [lo, hi] = p.soft || [p.min ?? 0, p.max ?? 1], v = t.node.params?.[t.param] ?? p.v, q = (hi - lo) / 4;
    const keyed = !!trackOf(t.node, t.param);
    const d = keyed ? { source: 'time', shape: 'pingpong', from: tidy(-q / 2), to: tidy(q / 2), every: 2, add: true }
      : { source: 'time', shape: 'pingpong', from: tidy(v), to: tidy(v + q > hi && v - q >= lo ? v - q : v + q), every: 2 };
    setDrive(t.node, t.param, d);
    if (isMuted(t.node, t.param)) unmute(t);
  }
  function unmute(t) { delete t.node.mute[t.param]; if (!Object.keys(t.node.mute).length) delete t.node.mute; }

  // The ~ beside a slider: opens the panel, and gives the slider a Drive the first time.
  function button(t, p) {
    const b = el('button', { type: 'button', className: 'tilde' + (of(t) ? ' on' : '') + (isOpen(t) ? ' open' : ''), textContent: '~', tabIndex: -1,
      title: of(t) ? 'The Drive of this slider' : 'Drive: let this slider move by a rule (the clock, a click, the sound)' });
    b.onclick = () => {
      if (isOpen(t)) open = null;
      else { open = own(t); if (!of(t)) { start(t, p); io.changed(); io.rebuild(); } }
      io.redraw();
    };
    return b;
  }

  const seg = (list, on, pick, title = '') => el('span', { className: 'seg', title }, ...Object.entries(list).map(([k, text]) => el('button', { type: 'button', textContent: text, className: k === on ? 'on' : '', onclick: () => { if (k !== on) pick(k); } })));
  function panel(id, k, p, t) {
    const d = of(t), ed = io.editor(), key = (q) => `${name(t)}_in_${q}_value`;
    const done = (build) => { io.changed(); if (build) io.rebuild(); io.redraw(); };
    const set = (patch) => { Object.assign(d, patch); traces.delete(name(t)); done(true); }; // what it did before says nothing about what it is now
    const choose = (shape, source = d.source) => {
      const was = shapeOf(d), next = shapeOf({ ...d, source, shape });
      // Round and round: a whole turn is what an angle asks for.
      const turn = next === 'spin' && was !== 'spin' && ANGLE.test(k) ? { to: (d.from || 0) + 360 } : next === 'expression' && d.expr === undefined ? { expr: startExpression(real(d, t.node), io.duration()) } : {};
      // Sound: the first output of a block of sound on this level, when there is one.
      const heard = source === 'sound' && d.source !== 'sound' && sounding()[0];
      set({ source, shape: next, ...turn, ...(heard ? { band: 'block', pick: heard.slice(0, 2) } : null) });
    };
    // The outputs of the blocks of sound on this level: [node, output, text].
    // (a Band first: what you mostly want to follow; the level of an Audio In last)
    const sounding = () => ed.numbers(id).filter(([n]) => SOUNDING.has(ed.graph.nodes[n]?.type)).sort((x, y) => RANK(ed.graph.nodes[x[0]].type) - RANK(ed.graph.nodes[y[0]].type));
    const source = paramOfDrive(d, 'source'), shape = shapeOf(d), clock = source === 'time';
    const canvas = clock || exampleOf(d) ? el('canvas', { className: 'dwave', title: clock ? 'What it does over the timeline' : 'One time: up in "attack" seconds and down in "release"' }) : null;
    const meter = el('canvas', { className: 'dmeter', title: METER });
    wave = { canvas, meter, t, d };
    const row = (...kids) => el('div', { className: 'drow' }, ...kids), [lo, hi] = p.soft || [p.min, p.max], span = hi - lo;
    const number = (q) => {
      const m = MODULATE[q], ends = q === 'from' || q === 'to', base = ends ? (d.add ? 0 : t.node.params?.[t.param] ?? p.v) : m.v;
      const v = paramOfDrive(d, q), range = ends ? (d.add ? [-span, span] : [lo, hi]) : m.soft || [m.min, m.max];
      return io.valueRow({
        name: q, help: m.help, value: v, base, range: [Math.min(range[0], v), Math.max(range[1], v)], ...(m.step ? { limit: [m.min, m.max] } : {}),
        put: (x) => {
          d[q] = x;
          io.say('set', { params: { [key(q)]: x, ...(q === 'times' || q === 'beats' ? { [key('every')]: everyOf(d, io.duration(), io.tempo(t.node)) } : {}) } });
          paint();
        },
        done: io.changed,
      });
    };
    const numbers = (list) => list.filter((q) => !MODULATE[q].choice && counts(d, q)).map(number), pair = (list) => (list.length > 1 ? [el('div', { className: 'pgroup dpair' }, ...list)] : list);
    // what it listens to
    const box = el('div', { className: 'drivebox' }, row(seg(SOURCE_NAMES, source, (s) => choose(d.shape, s), MODULATE.source.help)));
    if (source === 'sound') { // an output of a block of sound, or (as before) the sound of the page
      const list = sounding(), band = paramOfDrive(d, 'band'), now = band === 'block' ? 'b:' + (d.pick?.join('.') || '') : 'p:' + band;
      const pick = el('select', { title: 'What it listens to: an output of a block of sound on this level, or the sound of the page' },
        ...(list.length ? [] : [el('option', { value: 'b:', textContent: 'No Audio In here: add one (Tab, "Audio In")' })]),
        ...list.map(([n, o, text]) => el('option', { value: 'b:' + n + '.' + o, textContent: text })),
        ...Object.entries({ level: 'All', bass: 'Bass', mid: 'Mid', high: 'High' }).map(([k, text]) => el('option', { value: 'p:' + k, textContent: `The page: ${text.toLowerCase()} (old)` })));
      pick.value = [...pick.options].some((o) => o.value === now) ? now : list.length ? 'b:' + list[0].slice(0, 2).join('.') : 'p:level';
      pick.onchange = () => { const v = pick.value; set(v.startsWith('b:') ? { band: 'block', pick: v.length > 2 ? v.slice(2).split('.') : undefined } : { band: v.slice(2), pick: undefined }); };
      box.append(row(pick));
    }
    if (source === 'value') {
      const list = ed.numbers(id), now = d.pick?.join('.') || '';
      const pick = el('select', { title: 'The number it listens to' }, el('option', { value: '', textContent: list.length ? 'Choose a number…' : 'No node here gives a number' }), ...list.map(([n, o, text]) => el('option', { value: n + '.' + o, textContent: text })));
      pick.value = list.some(([n, o]) => n + '.' + o === now) ? now : '';
      pick.onchange = () => set({ pick: pick.value ? pick.value.split('.') : undefined });
      box.append(row(pick));
    }
    // what it makes of that, and between which numbers
    box.append(row(seg(Object.fromEntries(SHAPES[source].map((s) => [s, SHAPE_NAMES[s]])), shape, (s) => choose(s), MODULATE.shape.help)));
    if (shape === 'expression') box.append(...expression(d, t));
    box.append(...pair(numbers(RANGE)));
    const add = el('input', { type: 'checkbox', checked: !!d.add });
    add.onchange = () => {
      const v = t.node.params?.[t.param] ?? p.v, by = add.checked ? -v : v; // it goes on looking the same
      set({ ...shifted(d, by), add: add.checked || undefined });
    };
    box.append(el('label', { className: 'dadd', title: 'On: it is added to the slider and its keys. Off: it takes their place' }, add, 'Add to the slider and its keys'));
    // round after round, each starting where the last one ended
    if (counts(d, 'cumulative')) {
      const cum = el('input', { type: 'checkbox', checked: isCumulative(d) });
      cum.onchange = () => set({ cumulative: cum.checked ? 'on' : undefined, ...(cum.checked && d.at === undefined && !ANGLE.test(k) ? { at: tidy(+paramOfDrive(d, 'to') + 3 * (+paramOfDrive(d, 'to') - +paramOfDrive(d, 'from'))) } : {}) });
      box.append(el('label', { className: 'dadd dcumulative', title: MODULATE.cumulative.help }, cum, 'Cumulative'));
      if (isCumulative(d)) box.append(row(seg({ never: 'On and on', stop: 'Stop', wrap: 'Wrap' }, paramOfDrive(d, 'ends'), (ends) => set({ ends: ends === 'never' ? undefined : ends }), MODULATE.ends.help)), ...numbers(['at']));
    }
    // how fast, with a small picture of it
    const bpm = io.tempo(t.node);
    const tempo = clock && shape !== 'expression' ? seg({ every: 'Seconds', beats: 'Beats', fit: 'Fit in timeline' }, paramOfDrive(d, 'tempo'), (tempo) => {
      const now = everyOf(d, io.duration(), bpm); // it goes on at about the speed it has
      set(tempo === 'fit' ? { tempo, times: Math.max(1, Math.round(io.duration() / now)) } : tempo === 'beats' ? { tempo, beats: Math.max(0.25, Math.round(now * bpm / 60 * 4) / 4) } : { tempo, every: tidy(now) });
    }, MODULATE.tempo.help) : null;
    if (canvas) box.append(row(canvas));
    if (tempo) box.append(row(tempo, ...(paramOfDrive(d, 'tempo') === 'beats' ? [el('span', { className: 'dbpm', textContent: `${tidy(bpm)} a minute`, title: 'The tempo of the first Conductor on this level or around it; 120 without one' })] : [])));
    box.append(...numbers(TIMING));
    // what is needed less often
    const less = numbers(MORE.slice(0, 5));
    if (!clock) {
      const part = el('input', { type: 'checkbox', checked: paramOfDrive(d, 'window') === 'on' });
      part.onchange = () => set({ window: part.checked ? 'on' : undefined, ...(part.checked && d.closes === undefined ? { closes: io.duration() } : {}) });
      less.push(el('label', { className: 'dadd dwindow', title: MODULATE.window.help }, part, 'Active window'), ...pair(numbers(['opens', 'closes'])));
    }
    if (less.length) { const fold = el('details', { className: 'dmore', open: more }, el('summary', { textContent: 'More' }), ...less); fold.ontoggle = () => { more = fold.open; io.resized?.(); }; box.append(fold); }
    // what came in and went out, and the way it goes
    box.append(meter, el('div', { className: 'drow dpath' }, el('span', { className: 'dway', textContent: way(id, d), title: 'What moves this slider' }),
      el('button', { type: 'button', className: 'make', textContent: 'Open as nodes', title: 'Make a Modulate node of it, with a wire to this slider', onclick: () => {
        open = null;
        const was = name(t), now = ed.level.prefix + ed.openDrive(id, k);
        if (!traces.has(now)) for (const q of ['', 'I']) if (traces.has(was + q)) { traces.set(now + q, traces.get(was + q)); traces.delete(was + q); }
        io.renamed(now, was); paint();
      } }),
      ...(ed.conductor.can(id, k) ? [el('button', { type: 'button', className: 'make', textContent: 'Send to Conductor', title: 'This movement becomes a channel of the Conductor, with a wire back to this slider: then other sliders can have it too, each a little later', onclick: () => send(id, k) })] : []),
      el('button', { type: 'button', className: 'undo', textContent: '×', title: 'Take this Drive away', onclick: () => { open = null; setDrive(t.node, t.param, null); done(true); } })));
    return box;
  }

  // A slider becomes a channel of a Conductor, with what moves it. What was seen of its Drive goes along.
  function send(id, k) {
    const ed = io.editor(), t = io.target(id, k), was = of(t) && name(t);
    open = null;
    const made = ed.conductor.send(id, k);
    if (!made || !was) return made;
    const now = driveId(ed.level.prefix + made.id, made.name);
    for (const q of ['', 'I']) if (traces.has(was + q)) { traces.set(now + q, traces.get(was + q)); traces.delete(was + q); }
    io.renamed(now, was); paint();
    return made;
  }

  // Where it comes from and what becomes of it: Shape → Button.hover → Smooth push.
  function way(id, d) {
    const g = io.level(), source = paramOfDrive(d, 'source'), last = SHAPE_NAMES[shapeOf(d)], title = (n) => g.nodes[n]?.title || io.library()[g.nodes[n]?.type]?.title || '?';
    if (source !== 'value') return `${SOURCE_NAMES[source]} → ${last}`;
    if (!d.pick || !g.nodes[d.pick[0]]) return `nothing yet → ${last}`;
    const [n, o] = d.pick, from = g.wires.find((w) => w.to[0] === n && !w.to[1].startsWith(PORT) && g.nodes[w.from[0]]);
    return `${from ? title(from.from[0]) + ' → ' : ''}${title(n)}${o === 'out' ? '' : '.' + o} → ${last}`;
  }

  // The line an expression is written in. The wave goes along while you type; the slider follows when you leave
  // the line (or press Enter) and it can be read. Until then the last good one goes on.
  function expression(d, t) {
    const box = el('input', { type: 'text', className: 'dexpr', value: paramOfDrive(d, 'expr'), spellcheck: false, title: 'The number of this slider: ' + EXPR_HELP });
    const err = el('p', { className: 'nodehelp bad', hidden: true });
    const check = () => { err.textContent = driveProblem(box.value); err.hidden = !err.textContent; return err.hidden; };
    box.oninput = () => { if (check() && wave) { wave.d = { ...d, expr: box.value }; paint(); } };
    box.onchange = () => {
      if (!check()) return;
      if (wave) wave.d = d;
      if (box.value === d.expr) return;
      d.expr = box.value; traces.delete(name(t)); io.changed(); io.rebuild();
    };
    box.onkeydown = (e) => { if (e.key === 'Enter') box.blur(); };
    check();
    return [box, err, el('p', { className: 'nodehelp', title: EXPR_HELP, textContent: 't is the time in seconds. Try sin(t * 2) * 10, noise(t) * 50 or random(t * 2) * 50' })];
  }

  // ---------------------------------------------------------------- what it did
  // The numbers that came back from the page, per Drive, by step: the wave of one that nobody can know ahead.
  const traces = new Map();
  function heard({ frame, values }) {
    for (const [n, v] of Object.entries(values)) {
      let list = traces.get(n);
      if (!list) traces.set(n, list = []);
      while (list.length && list[list.length - 1][0] >= frame) list.pop(); // the clock went back
      list.push([frame, v]);
      if (list.length > 4000) list.splice(0, 1000);
    }
  }
  const last = (n, f) => { const l = traces.get(n), x = l?.[l.length - 1]; return x && Math.abs(x[0] - f) < 30 ? x[1] : null; };
  // What it gives at this moment: worked out here when that can be done, else what the page said last.
  const at = (t, f) => driveAt(real(of(t), t.node), f, io.duration()) ?? last(name(t), f);
  // The wave between two steps into a box of a canvas. d: the parameters; n: its name, for what it did. Gives the
  // numbers it goes between, or null when there is nothing to draw yet.
  function draw(c, d, n, f0, f1, x0, w, y0, h, ahead = paramOfDrive(d, 'source') === 'time') {
    const dur = io.duration(), pts = [];
    if (ahead) for (let x = 0; x <= w; x += 1) { const f = Math.round(f0 + (f1 - f0) * x / w); const v = driveAt(d, f, dur); if (v !== null) pts.push([x0 + x, v]); }
    else for (const [f, v] of traces.get(n) || []) if (f >= f0 && f <= f1) pts.push([x0 + (f - f0) / (f1 - f0) * w, v]);
    // An expression has no from and to: the wave fills the box.
    return line(c, pts, shapeOf(d) === 'expression' ? [] : [paramOfDrive(d, 'from'), paramOfDrive(d, 'to')], y0, h);
  }
  // Points [x, number] as a line in a box, between the numbers it has to show at least and those it has. One that
  // stays the same lies in the middle. Gives the numbers it goes between, or null when there is nothing to draw yet.
  function line(c, pts, least, y0, h) {
    if (!pts.length) return null;
    let lo = Math.min(Infinity, ...least), hi = Math.max(-Infinity, ...least);
    for (const [, v] of pts) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const Y = (v) => y0 + h - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * h;
    c.beginPath(); pts.forEach(([x, v], i) => (i ? c.lineTo(x, Y(v)) : c.moveTo(x, Y(v)))); c.stroke();
    return [lo, hi];
  }
  // The curve of a node that gives a number: large in the panel of a Modulate, and on the node itself (size: [w, h],
  // there the labels are left out).
  const views = new Map(); // canvas -> what it shows, for as long as it is on screen
  function view(canvas, id, node, flat, size = null) { views.set(canvas, { id, node, flat, size }); canvas.classList.toggle('wave', !!size); return canvas; }
  // The nodes a number depends on, as text: the curve is worked out again when that changed.
  function chain(g, id, seen = new Set()) {
    if (seen.has(id) || !g.nodes[id]) return '';
    seen.add(id);
    const { x, y, ...n } = g.nodes[id];
    return JSON.stringify(n) + g.wires.filter((w) => w.to[0] === id).map((w) => JSON.stringify(w) + chain(g, w.from[0], seen)).join();
  }
  // How the numbers of a node of this level go: ahead(out) gives frame -> number for what goes by the clock, and null
  // for what only the page knows. It is worked out again when something in front of it changed.
  const known = new Map();
  function aheadAt(id, out, param = null, level = null) { // param: one slider of the node instead of an output; level: { g, prefix } of a subnet inside this level
    const g = level?.g || io.level(), at = (level?.prefix || '') + id + '.' + (out || '') + (param === null ? '' : '~' + param), now = chain(g, id) + '|' + io.duration() + '|' + io.tempo(null) + '|' + (io.sounds?.version ?? '');
    const was = known.get(at);
    if (was?.now === now) return was;
    if (known.size > 400) known.clear();
    const got = { now, ahead: aheadOf(g, id, { library: io.library(), duration: io.duration(), bpm: io.tempo(null), out, param, audio: io.audio?.() }) };
    known.set(at, got);
    return got;
  }
  const traceOf = (n) => traces.get(n) || [];
  // The channels of a Conductor on the node itself: each a small curve beside its output.
  function paintChannels(cv, { id, node, flat, size: [w, h] }) {
    const list = channelsOf(node), end = io.duration() * 60, f = io.frame();
    const all = list.map((c) => ({ c, know: aheadAt(id, c.name), told: traceOf(channelName(flat, c.name)) }));
    const sig = [w, h, f, ...all.map((a) => a.know.now.length + a.c.name + (a.know.ahead ? '' : a.told.at(-1)?.join()))].join();
    if (cv.sig === sig && cv.knows?.every((k, i) => k === all[i]?.know)) return;
    cv.sig = sig; cv.knows = all.map((a) => a.know);
    cv.width = w * 2; cv.height = h * 2;
    const c = cv.getContext('2d'), row = (h - 12) / Math.max(1, list.length), wide = w - 106, x0 = 36; // (between the name of its input and those of its outputs)
    c.scale(2, 2); c.lineWidth = 1.5; c.lineJoin = 'round';
    all.forEach(({ know, told }, i) => {
      const y = 6 + row * i, f0 = know.ahead ? 0 : Math.max(0, f - 300), f1 = know.ahead ? end : Math.max(300, f);
      if (know.ahead && know.wide !== wide) { know.wide = wide; know.pts = []; for (let x = 0; x <= wide; x++) { const v = know.ahead(Math.round(x / wide * end)); if (v !== null) know.pts.push([x0 + x, v]); } }
      const pts = know.ahead ? know.pts : told.filter(([q]) => q >= f0 && q <= f1).map(([q, v]) => [x0 + (q - f0) / (f1 - f0) * wide, v]);
      const still = pts.every(([, v]) => v === pts[0][1]);
      c.strokeStyle = still ? 'rgba(255,255,255,0.22)' : OUT; line(c, pts, [], y + 4, row - 8);
      if (!still) { c.fillStyle = token('--playhead'); c.fillRect(x0 + (know.ahead && f > f1 ? f % end : Math.min(f, f1) - f0) / (f1 - f0) * wide, y + 2, 1.5, row - 4); }
    });
  }
  // The waveform of an Audio In on the node, over the timeline as it is heard there (start, loop).
  function paintWave(cv, { node, flat, size }) {
    const t = io.sounds?.table(flat), [w, h] = size || [cv.clientWidth, cv.clientHeight], end = Math.max(1, io.duration() * 60), f = io.frame(), lib = io.library();
    const L = node.params?.from && node.params.from !== 'file' ? io.sounds?.lately(flat) : null;
    const sig = [w, h, f, t?.steps, t?.src, node.params?.start, node.params?.end, node.params?.from, L?.k].join();
    if (cv.sig === sig || !w) return;
    cv.sig = sig; cv.width = w * 2; cv.height = h * 2;
    const c = cv.getContext('2d'), mid = h / 2;
    c.scale(2, 2);
    if (L) { // live: the last seconds it heard, now at the right
      let most = 1e-3; for (let i = 0; i < L.steps * 2; i++) most = Math.max(most, Math.abs(L.wave[i]));
      c.fillStyle = AUDIO;
      for (let x = 0; x < w; x++) { const i = Math.min(L.steps - 1, Math.floor(x / w * L.steps)), lo = L.wave[i * 2] / most, hi = L.wave[i * 2 + 1] / most; c.fillRect(x, mid - hi * (mid - 3), 1, Math.max(1, (hi - lo) * (mid - 3))); }
      c.fillStyle = token('--playhead'); c.fillRect(w - 1.5, 0, 1.5, h);
      return;
    }
    if (!t) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.font = '10px ui-monospace, Consolas, monospace'; c.fillText(node.params?.from === 'mic' ? 'live: the microphone' : node.params?.from === 'page' ? 'live: the sound of the page' : node.params?.src ? 'reading the file…' : 'choose a sound file', 6, mid + 3); return; }
    c.fillStyle = AUDIO;
    for (let x = 0; x < w; x++) {
      let lo = 0, hi = 0;
      for (let q = Math.floor(x / w * end); q < Math.floor((x + 1) / w * end); q++) { const k = io.sounds.fileStep(q, node, lib, t.steps); if (k < 0) continue; lo = Math.min(lo, t.wave[k * 2]); hi = Math.max(hi, t.wave[k * 2 + 1]); }
      c.fillRect(x, mid - hi * (mid - 3), 1, Math.max(1, (hi - lo) * (mid - 3)));
    }
    c.fillStyle = token('--playhead'); c.fillRect((f % end) / end * (w - 1), 0, 1.5, h);
  }
  function paintView(cv, v) {
    const { id, node, flat, size } = v;
    if (node.type === 'blendspace') { if (io.level().nodes[id] === node) io.plane?.(cv, id, node, flat, size); return; }
    if (node.type === 'conductor' && io.level().nodes[id] === node) { paintChannels(cv, v); return; }
    if (node.type === 'audioin' && io.level().nodes[id] === node) { paintWave(cv, v); return; }
    if (node.type === 'audiohub' && io.level().nodes[id] === node) { paintWave(cv, { ...v, flat: v.flat + '_a' }); return; } // (the Audio In inside it)
    const [w, h] = size || [cv.clientWidth, cv.clientHeight], mod = node.type === 'modulate', d = mod ? node.params || {} : null, end = io.duration() * 60, f = io.frame(), g = io.level();
    if (!w || g.nodes[id] !== node) return;
    const lv = io.liveColumn?.(id);
    if (lv) { // a block on a live sound: what it gave lately, now at the right
      if (cv.sig === 'live' + lv.k + w + h) return;
      cv.sig = 'live' + lv.k + w + h;
      const dpr = size ? 2 : devicePixelRatio || 1, n = lv.values.length;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const c = cv.getContext('2d'); c.scale(dpr, dpr); c.strokeStyle = OUT; c.lineWidth = size ? 2 : 1.6; c.lineJoin = 'round';
      line(c, Array.from(lv.values, (v, i) => [(i + 1) / n * w, v]), [], 8, h - 16);
      c.fillStyle = token('--playhead'); c.fillRect(w - 1.5, 0, 1.5, h);
      cv.now = null; cv.pts = null;
      return;
    }
    // Known ahead: what goes by the clock. Else what it did until now, as the page told.
    const now = aheadAt(id);
    if (cv.now !== now) { cv.now = now; cv.ahead = now.ahead; cv.pts = null; }
    const ahead = cv.ahead, f0 = ahead ? 0 : Math.max(0, f - 300), f1 = ahead ? end : Math.max(300, f), dpr = size ? 2 : devicePixelRatio || 1, list = traces.get(flat);
    const sig = [f, f0, f1, w, h, dpr, list?.length, list?.at(-1)?.[0]].join();
    if (cv.sig === sig && cv.pts) return;
    cv.sig = sig;
    if (ahead) { if (!cv.pts || cv.wide !== w) { cv.wide = w; cv.pts = []; for (let x = 0; x <= w; x++) { const v = ahead(Math.round(x / w * end)); if (v !== null) cv.pts.push([x, v]); } } }
    else cv.pts = (list || []).filter(([q]) => q >= f0 && q <= f1).map(([q, v]) => [(q - f0) / (f1 - f0) * w, v]);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'), small = size && h < 70, top = small ? 7 : size ? 12 : 8, foot = small ? 7 : size ? 12 : 18, X = (q) => (q - f0) / (f1 - f0) * (w - 1);
    c.scale(dpr, dpr);
    const secs = (f1 - f0) / 60, step = [0.5, 1, 2, 5, 10, 30, 60, 120].find((s) => s / secs * w >= 34) || 300;
    c.font = '10px ui-monospace, Consolas, monospace';
    for (let s = Math.ceil(f0 / 60 / step) * step; s * 60 <= f1; s += step) {
      c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(Math.round(X(s * 60)), 0, 1, h);
      if (!size && X(s * 60) < w - 26) { c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillText(tidy(s) + 's', X(s * 60) + 3, h - 4); }
    }
    c.strokeStyle = OUT; c.lineWidth = size ? 2 : 1.6; c.lineJoin = 'round';
    const span = line(c, cv.pts, mod && shapeOf(d) !== 'expression' ? [paramOfDrive(d, 'from'), paramOfDrive(d, 'to')] : [], top, h - top - foot);
    if (span && !size) { // between which numbers it goes
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.textAlign = 'right';
      c.fillText(tidy(span[1]), w - 4, 11); c.fillText(tidy(span[0]), w - 4, h - 4); c.textAlign = 'left';
    }
    c.fillStyle = token('--playhead'); c.fillRect(X(ahead && f > f1 ? f % end : Math.min(f, f1)), 0, size ? 1.5 : 1, h);
  }
  // The meter: what came in (blue) and what went out (green) over the last seconds, with the number it is at.
  const meters = new Map(); // canvas -> { d(), name, told() }, for the panel of a Modulate node
  const METER = `IN: what it listens to. OUT: what goes to the slider. The last ${SECONDS} seconds, now is at the right`;
  function meter(canvas, d, name, moved) { meters.set(canvas, { d, name, moved }); canvas.title = METER; return canvas; }
  function paintMeter(cv, given, n, moved = false, node = null) { // moved: something else moves its numbers, so only the page knows
    const w = cv.clientWidth, h = cv.clientHeight, dpr = devicePixelRatio || 1, f = io.frame(), f0 = f - SECONDS * 60, half = h / 2, left = 30, right = 44, dur = io.duration();
    if (!w) return;
    const d = real(given, node), clock = paramOfDrive(d, 'source') === 'time', known = clock && !moved && driveAt(d, f, dur) !== null;
    const sig = [JSON.stringify(d), n, f, w, dpr, dur, traces.get(n)?.length, traces.get(n)?.at(-1)?.join(), traces.get(n + 'I')?.at(-1)?.join()].join();
    if (cv.sig === sig) return;
    cv.sig = sig; cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'), X = (q) => left + (q - f0) / (f - f0) * (w - left - right);
    c.scale(dpr, dpr); c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 1.4;
    const ahead = (give) => { const pts = []; for (let q = Math.max(0, f0); q <= f; q += 2) { const v = give(q); if (v !== null) pts.push([X(q), v]); } return pts; };
    const told = (name) => (traces.get(name) || []).filter(([q]) => q >= f0 && q <= f).map(([q, v]) => [X(q), v]);
    const rows = [['IN', IN, clock ? (shapeOf(d) === 'expression' ? ahead((q) => q / 60) : ahead((q) => clockOf(d, q, dur))) : told(n + 'I'), [0, 1]], ['OUT', OUT, known ? ahead((q) => driveAt(d, q, dur)) : told(n), shapeOf(d) === 'expression' ? [] : [paramOfDrive(d, 'from'), paramOfDrive(d, 'to')]]];
    rows.forEach(([text, colour, pts, least], i) => {
      c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(left, i * half + 2, w - left - right, half - 4);
      c.fillStyle = colour; c.fillText(text, 5, (i + 0.5) * half);
      c.strokeStyle = colour; line(c, pts, least, i * half + 5, half - 10);
      if (pts.length) c.fillText(String(tidy(+pts.at(-1)[1].toFixed(3))), w - right + 5, (i + 0.5) * half);
    });
  }
  function paint() {
    io.painted?.();
    const away = !!document.querySelector('.graph.mid, .graph.far'); // zoomed out the curves on the nodes are not there
    for (const [cv, v] of views) if (!cv.isConnected) views.delete(cv); else if (!(away && v.size)) paintView(cv, v);
    for (const [cv, v] of meters) if (cv.isConnected) paintMeter(cv, v.d(), v.name, v.moved()); else meters.delete(cv);
    if (wave?.meter.isConnected) paintMeter(wave.meter, wave.d, name(wave.t), false, wave.t.node);
    const cv = wave?.canvas;
    if (!cv?.isConnected) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = devicePixelRatio || 1, c = cv.getContext('2d'), end = io.duration() * 60, f = io.frame();
    if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; c.scale(dpr, dpr);
    c.strokeStyle = OUT; c.lineWidth = 1.3;
    const one = exampleOf(wave.d);
    if (one) { line(c, Array.from({ length: w + 1 }, (_, x) => [x, one.at(x / w * one.seconds)]), [0, 1], 4, h - 8); return; }
    draw(c, real(wave.d, wave.t.node), name(wave.t), 0, end, 0, w, 4, h - 8);
    c.fillStyle = '#fff'; c.fillRect(Math.min(1, f / end) * (w - 1), 0, 1, h);
  }

  return { of, name, real, isOpen, button, panel, send, heard, at, last, draw, line, aheadAt, traceOf, paint, view, meter };
}
