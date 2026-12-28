// bbops live studio — keys on the sliders, and the tracks in the timeline.
//
// Every number, colour and choice can move by itself: the diamond beside it puts a key at the current time, and
// from then on every change of that slider makes a key at that time. The keys are kept at the node in the
// graph (node.keys, see runtime/src/graph/tracks.js); a subnet keeps those of the parameters it shows.
//
// The tracks grow up out of the timeline, over the work: the canvas keeps its size, so looking at keys
// never disturbs a simulation. They show the selected node, or every node of the level you are in that moves.
// Below them, right above the line, the scenes of a Scenes with keys on "pick" are a row of blocks to edit (the montage).
//
// The page works every track out by itself. The studio only sends a track when it changes ("timeline"), so
// nothing is built again; the panel works out the same numbers here, to let the sliders follow the time.

import { onMenu } from './menu.js';
import { token } from './tokens.js';
import { AFTERS, EASES, afterOf, handlesOf, keyable, blocksOf, keyAt, ownCuts, playRange, transitionOf, limitsOf, liveTrack, moveBlock, moveCut, splitAt, dropBlock, insertBlock, placeBlock, cutNear, volumeOf, setVolume, putKey, setAfter, setTrack, trackOf, valueAt, wayAt } from '../runtime/src/graph/tracks.js';
import { isMuted, setDrive, setMute, shifted } from '../runtime/src/graph/modulate.js';
import { STATE, differs, glides, listOf, mixAt } from '../runtime/src/graph/states.js';
import { PORT, portable } from '../runtime/src/graph/types.js';
import { defOf, target as targetIn } from '../runtime/src/graph/subnet.js';
import { writeParam } from '../runtime/src/graph/edit.js';

const ROW = 18, HEADROW = 20, PADX = 8;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const tidy = (v) => (typeof v === 'number' ? +v.toPrecision(6) : Array.isArray(v) ? v.map((x) => +x.toFixed(4)) : v);
const rgb = (s) => { const n = parseInt(String(s).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const css = (c) => `rgb(${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(',')})`;
const AFTER_SIGN = { hold: '⇥', loop: '↻', pingpong: '⇄' }, AFTER_TEXT = { hold: 'it stays there', loop: 'it starts again at the first key', pingpong: 'it goes back and forth' };

// io: { S, UI, keepUI, editor(), target(id, k), say(type, data), frame() the step now, line() { from, seconds }
//       what the ruler shows, driven(id, k) a wire has taken the place of the slider, changed() after an edit
//       (undo, saving), redraw() the panel, rebuild() the kernels, seek(frame), drives the Drives (drive.js),
//       setRange([from, to] or null) the part that plays, valueRow() a slider,
//       moved(node) does a Drive or a wire move the slider "state" of this node }
export function createKeys(io) {
  const { S, UI } = io;
  const $ = (id) => document.getElementById(id);
  const box = $('t-tracks'), names = $('t-names'), canvas = $('t-lanes'), bar = $('t-keybar');
  const now = () => Math.max(0, Math.floor(io.frame()));
  // A number that is not in the kernels until the graph speaks of it ("wakes" in nodes.js) needs them built again for its first key.
  const sleeps = (t) => !!S.page.asleep?.includes(t.key) || !(t.key in S.page.values) && !!S.page.library[t.node.type]?.params[t.param]?.wakes;
  // What the library says of the parameter behind a slider.
  const about = (t) => (t.param === STATE ? defOf(t.node, S.page.library) : S.page.library[t.node.type])?.params[t.param];
  const limits = (t) => { const params = t.knob || t.param === STATE ? defOf(t.node, S.page.library)?.params : S.page.library[t.node.type]?.params; return limitsOf(params?.[t.param], (q) => t.node.params?.[q] ?? params[q].v); };
  // A choice is part of the kernels: they are built again when its keys use a word that is not in them.
  const unbuilt = (t) => {
    const p = about(t);
    if (!p?.choice || p.dom) return false;
    const have = S.page.words?.[t.key], tr = awake(t);
    return !tr || !have || tr.some((k) => !have.includes(String(k.v)));
  };
  // A slider that differs between states: its keys take the place of the states, which is another wire in the kernels.
  const rewired = (t) => glides(t.node) && differs(t.node, t.param) && !about(t)?.dom && !!awake(t) === `${t.flat}S${t.param}_v0` in S.page.values;
  // The first transition of its own in a montage (and the last one that goes): the kernels hold every kind, or only one.
  const recut = (t) => !!about(t)?.jumps && ownCuts(awake(t)) !== !!S.page.cuts?.includes(t.flat);
  // The first key on something in front of a wire with a delay: its twin gets a number of its own (graph/delay.js).
  const twinned = (t) => !!awake(t) && !!S.page.behind?.seen.includes(t.flat) && !S.page.behind.keys.includes(t.track || t.key);
  const send = (t) => { if (unbuilt(t) || twinned(t) || recut(t) || awake(t) && sleeps(t) || rewired(t)) io.rebuild(); else io.say('timeline', { tracks: { [t.track || t.key]: awake(t) && liveTrack(t.node, t.param) } }); };
  const locked = () => !!io.editor()?.level.locked;

  // ---------------------------------------------------------------- one slider
  const track = (t) => trackOf(t?.node, t?.param);
  const awake = (t) => (t && isMuted(t.node, t.param) ? null : track(t)); // the track, unless it is muted
  const { drives } = io;
  // The number a slider shows: of its track at this moment, else its own.
  const value = (t, f = now()) => { const v = awake(t) ? valueAt(liveTrack(t.node, t.param), f, limits(t))
    : t?.param === STATE && glides(t.node) ? stateNow(t.node, t.flat, f) : t?.state !== undefined ? mixAt(listOf(t.node, t.param), stateNow(t.node, t.flat, f), limits(t) || {}) : t?.node.params?.[t.param]; return isCol(t) && typeof v === 'string' ? rgb(v) : v; };
  // Where a node is along its states. What a Drive or a wire makes of it only the page knows.
  function stateNow(node, flat, f = now()) {
    const own = +node.params?.[STATE] || 0;
    if (isMuted(node, STATE)) return own;
    const at = io.mixed?.(node); // a Blend Space: the state of the point with the most weight
    if (at != null) return at;
    const heard = io.moved(node) ? drives.last(flat + 'S', f) : null;
    return heard ?? (trackOf(node, STATE) ? valueAt(liveTrack(node, STATE), f, { min: 0, max: node.states.length - 1 }) : own);
  }
  const isCol = (t) => Array.isArray(t && about(t)?.v); // a colour, also one that is written as #rrggbb

  // A slider with keys that is moved makes a key at the current time. Says whether it did; without keys the
  // slider is written as it always was. While the clock runs the moment would slip away under the hand: then
  // the clock is stopped first, and what was asked for is written at the very step it stopped at.
  const held = new Map();
  let heldDone = false;
  function write(t, v) {
    if (!t || v == null || !awake(t)) return false;
    if (S.clock.paused) { put(t, v); return true; }
    if (!held.size) io.say('pause', { on: true });
    held.set(t.key, { t, v });
    return true;
  }
  function put(t, v, f = now()) {
    const d = drives.of(t), slept = isMuted(t.node, t.param);
    // The first key of a slider with a Drive: from here on the Drive swings around the keys, looking the same.
    if (d && !d.add) setDrive(t.node, t.param, { ...shifted(d, -v), add: true });
    if (slept) setMute(t.node, t.param, false);
    if (d && (slept || !d.add)) io.rebuild();
    putKey(t.node, t.param, f, v, about(t)?.jumps ? 'constant' : undefined); // the number of a scene jumps
    if (t.param === STATE) writeParam(t, v); else (t.node.params ||= {})[t.param] = v;
    send(t); draw();
  }
  function stopped() {
    if (!held.size) return;
    for (const { t, v } of held.values()) put(t, v);
    held.clear(); follow(true);
    if (heldDone) { heldDone = false; io.changed(); }
  }
  // A hand on the canvas takes a slider from its keys for a moment, while the clock runs (on), and gives it back.
  const lend = (t, on) => io.say('timeline', { tracks: { [t.track || t.key]: on ? null : awake(t) && liveTrack(t.node, t.param) } });
  // The end of a drag. False: the clock still has to stop, the change is finished after that.
  const finish = () => { if (held.size) { heldDone = true; return false; } return true; };

  // The diamond: a key at this time, or that key away again. The last key that goes leaves the slider where it stands.
  function toggle(t, p, on) {
    if (!t || locked()) return;
    const f = now(), v = tidy(value(t, f) ?? p.v), has = !!keyAt(track(t), f);
    if (on === undefined ? has : !on) { if (has) clear(t, track(t).filter((k) => k.f !== f), v); }
    else if (!has) put(t, v, f);
  }
  function clear(t, left, v = tidy(value(t))) {
    setTrack(t.node, t.param, left);
    if (!left?.length) { // (with states the number goes into the state you are on)
      const to = t.again?.() || t;
      writeParam(to, v); send(to); if (!unbuilt(to) && !rewired(to)) io.say('set', { params: { [to.key]: v } });
    } else send(t);
    draw();
  }
  function step(t, dir) {
    const f = now(), tr = track(t) || [], k = dir < 0 ? tr.findLast((x) => x.f < f) : tr.find((x) => x.f > f);
    if (k) io.seek(k.f);
  }

  // ‹ ◆ › beside a slider. Every row that is on screen follows the time (follow).
  let rows = [], heads = [], others = []; // others: what else on screen goes along with the time
  const state = (n, t, f) => { const tr = awake(t); n.classList.toggle('keyed', !!tr); n.classList.toggle('onkey', !!keyAt(tr, f)); };
  function controls(id, k, p, row) {
    const t = () => io.target(id, k);
    const b = (cls, text, title, go) => el('button', { type: 'button', className: cls, textContent: text, title, tabIndex: -1, onclick: go });
    const done = () => { io.changed(); io.redraw(); };
    const gem = b('gem', '', 'Key at this time (K with the mouse over it). Right click: the menu of its keys', () => { toggle(t(), p); done(); });
    gem.clearAll = () => { if (track(t()) && !locked()) { clear(t(), null); done(); } }; // (also "Remove all keys" in the menu of the row)
    // A right click is a menu, never a deletion by itself (studio/menu.js).
    onMenu(gem, () => {
      const tr = track(t()), on = !!keyAt(tr, now()), off = locked();
      return { head: 'Keys of ' + k, items: [
        { label: 'To the key before', run: () => step(t(), -1), off: !tr?.some((x) => x.f < now()) },
        { label: 'To the next key', run: () => step(t(), 1), off: !tr?.some((x) => x.f > now()) },
        { sep: true },
        { label: on ? 'Remove the key here' : 'Set a key here', key: 'K', run: () => { toggle(t(), p); done(); }, off },
        { sep: true },
        { label: tr?.length > 1 ? `Remove all ${tr.length} keys` : 'Remove all keys', run: gem.clearAll, off: off || !tr?.length },
      ] };
    });
    const tilde = portable(p) && !io.driven(id, k) ? drives.button(t(), p) : '';
    const wrap = el('span', { className: 'anim' }, tilde, b('prev', '‹', 'To the key before', () => step(t(), -1)), gem, b('next', '›', 'To the next key', () => step(t(), 1)));
    row.dataset.anim = k;
    rows.push({ row, t: t(), k, p });
    state(row, t(), now());
    return wrap;
  }
  // A row without these buttons that goes along all the same: "state" with a wire into it.
  const watch = (id, k, p, row) => { rows.push({ row, t: io.target(id, k), k, p }); };
  // The diamond in the head of a node: every slider and colour of the node at once, and the choices that have keys.
  const all = (id) => Object.entries(io.editor().def(id)?.params || {}).filter(([k, p]) => keyable(p) && !io.driven(id, k)).map(([k, p]) => [io.target(id, k), p]).filter(([t]) => t && t.state === undefined && (!drives.of(t) || drives.of(t).add)); // (what the states move has "state" for its keys)
  function headControl(id) {
    const list = () => all(id).filter(([t, p]) => track(t) || !p.choice && rows.some((r) => r.t?.key === t.key)); // what the panel shows, or what has keys
    if (!all(id).length) return '';
    const gem = el('button', { type: 'button', className: 'gem', title: 'Key every slider and colour of this node at this time (K with the mouse anywhere else)' });
    gem.onclick = () => {
      const f = now(), on = !list().every(([t]) => keyAt(track(t), f));
      for (const [t, p] of list()) toggle(t, p, on);
      io.changed(); io.redraw();
    };
    heads.push({ id, gem, list });
    return gem;
  }
  const fresh = () => { rows = []; heads = []; others = []; shownAt = -1; };
  const also = (fn) => others.push(fn);
  // K anywhere else: the whole node that is selected.
  const keyNode = () => { const head = heads.find((h) => h.id === io.editor().selected); if (!head?.gem.isConnected || locked()) return false; head.gem.click(); return true; };
  // K, with the mouse over a slider.
  function keyUnder(x, y) {
    const row = document.elementFromPoint(x, y)?.closest?.('[data-anim]'), r = rows.find((q) => q.row === row);
    if (!r || locked()) return false;
    toggle(r.t, r.p); io.changed(); io.redraw();
    return true;
  }
  const track0 = () => rows.some((r) => awake(r.t) || r.t && glides(r.t.node));
  // The sliders on screen go along with the time.
  let shownAt = -1;
  function follow(force = false) {
    const f = now();
    if (f === shownAt && !force) return;
    shownAt = f;
    let turned = false;
    for (const { row, t, p } of rows) {
      if (t?.param === STATE && io.moved(t.node)) { const v = value(t, f); state(row, t, f); if (typeof v === 'number') row.follow?.(+v.toFixed(3)); continue; }
      const d = !isMuted(t?.node, t?.param) && !row.classList.contains('driven') && drives.of(t);
      row.classList.toggle('drv', !!d);
      if (d && !d.add) { const v = drives.at(t, f); if (v != null) row.follow?.(+v.toFixed(3)); continue; }
      if (!track(t) && !row.classList.contains('keyed') && t?.state === undefined) continue;
      state(row, t, f);
      if (!awake(t) && t?.state === undefined || held.has(t.key)) continue;
      const v = value(t, f);
      if (p.choice && row.dataset.word !== undefined && row.dataset.word !== v) turned = true;
      if (p.choice) row.dataset.word = v;
      row.follow?.(typeof v === 'number' ? +v.toFixed(4) : v);
    }
    if (track0()) for (const fn of others) fn();
    // Another word of a choice can show other parameters.
    if (turned && S.clock.paused) { io.redraw(); return; }
    for (const head of heads) {
      const tr = head.list().map(([t]) => track(t)).filter(Boolean);
      head.gem.classList.toggle('keyed', tr.length > 0); head.gem.classList.toggle('onkey', tr.some((x) => keyAt(x, f)));
    }
  }

  // ---------------------------------------------------------------- the tracks
  let lanes = [];            // { id, title, list } for a node or { id, t, k, p } for a slider, with y and h
  let picked = new Set();    // the keys that are selected (the objects in the graph)
  let drag = null, clip = null, from = 0, seconds = 10;
  const width = () => canvas.clientWidth;
  const X = (f) => PADX + (f / 60 - from) / seconds * (width() - 2 * PADX);
  const F = (x) => Math.max(0, Math.round((from + (x - PADX) / (width() - 2 * PADX) * seconds) * 60));
  const moving = (id) => Object.entries(io.editor().def(id)?.params || {}).filter(([, p]) => keyable(p)).map(([k, p]) => ({ id, k, p, t: io.target(id, k) })).filter((r) => track(r.t) || drives.of(r.t) && !io.driven(id, r.k));
  // In the view "All" also what a wire moves: to see, the keys of it are at the other end.
  const wiredIn = (id) => { const ed = io.editor(); return !UI.tracksAll ? [] : ed.graph.wires.filter((w) => w.to[0] === id && w.to[1].startsWith(PORT)).map((w) => ({ id, k: w.to[1].slice(PORT.length), wire: w, t: io.target(id, w.to[1].slice(PORT.length)) })).filter((r) => r.t && (io.driven(id, r.k) || !track(r.t))); };
  // And every key inside a subnet, at any depth: shown small in its head.
  const within = (node) => Object.values(node?.type === 'subnet' ? node.graph?.nodes || {} : {}).flatMap((n) => [...Object.values(n.keys || {}), ...within(n)]);
  // What a Modulate node gives is a wave as well.
  const gives = (id) => { const ed = io.editor(), node = ed.graph.nodes[id]; return node.type === 'modulate' && !node.bypass ? [{ id, k: 'out', mod: true, t: { node, param: 'out', flat: ed.level.prefix + id } }] : []; };
  function collect() {
    const ed = S.mode === 'graph' && S.graph ? io.editor() : null;
    if (!ed) return [];
    const ids = (UI.tracksAll ? Object.keys(ed.graph.nodes) : ed.selection).filter((id) => ed.def(id));
    const out = [];
    let y = 0;
    for (const id of ids) {
      const list = [...gives(id), ...moving(id).filter((r) => !UI.tracksAll || !io.driven(id, r.k)), ...wiredIn(id)], inner = UI.tracksAll ? within(ed.graph.nodes[id]) : [];
      if (!list.length && !inner.length) continue;
      // Keys with a wire into "time": the start of the timeline is their own start, a click for instance.
      const own = ed.graph.nodes[id].type === 'keys' && ed.graph.wires.some((w) => w.to[0] === id && w.to[1] === 'time');
      out.push({ id, title: ed.def(id).title + (own ? ' · on "time"' : '') + (inner.length ? ` · ${inner.length} inside` : ''), list, inner, y, h: HEADROW }); y += HEADROW;
      for (const r of list) { out.push({ ...r, y, h: ROW }); y += ROW; }
    }
    return out;
  }
  let sig = '';
  function draw() {
    lanes = UI.tracks === false ? [] : collect();
    findMontage();
    if (cut && !cutting && !cut.box.contains(document.activeElement)) drawCut();
    const on = lanes.length > 0, wide = io.motion?.().draw();
    box.hidden = !on && !montage && !wide; $('timeline').classList.toggle('tracks', on || !!montage || !!wide);
    if (wide) io.motion().paint(); // (now that it is on screen)
    bar.hidden = canvas.parentElement.hidden = !on;
    $('t-keys').classList.toggle('on', UI.tracks !== false);
    for (const b of $('t-which').children) b.classList.toggle('on', (b.dataset.which === 'all') === !!UI.tracksAll);
    $('t-which').hidden = $('t-keys').hidden = S.mode !== 'graph';
    if (!on) { picked.clear(); closeCurve(); paint(); return; }
    const alive = new Set(lanes.flatMap((l) => (l.t && !l.wire && track(l.t)) || []));
    if (curve && !curve.keys.every((k) => alive.has(k))) closeCurve();
    for (const k of picked) if (!alive.has(k)) picked.delete(k);
    const chosen = io.editor().selected, s = lanes.map((l) => l.id + '.' + (l.k || l.title) + (l.t && isMuted(l.t.node, l.t.param) ? '-' : '') + (l.wire ? 'w' : l.t && !l.mod && track(l.t) ? 'k' : '') + (l.t && !l.wire && !l.mod && track(l.t)?.length > 1 ? afterOf(l.t.node, l.t.param) : '')).join('|') + '#' + chosen;
    if (s !== sig) {
      sig = s;
      names.replaceChildren(...lanes.map((l) => {
        const off = l.t && isMuted(l.t.node, l.t.param);
        const to = el('button', { type: 'button', className: l.t ? 'tname' : 'thead' + (l.id === chosen ? ' on' : ''), textContent: l.t ? l.p?.label || l.k : l.title, title: l.inner?.length ? 'Select this node (double click: go inside, to its keys)' : 'Select this node', tabIndex: -1, onclick: () => io.editor().focus(io.editor().level.prefix + l.id), ondblclick: () => { if (l.inner?.length) io.editor().enter(l.id); } });
        if (!l.t) return to;
        const now = () => io.target(l.id, l.k); // at the click: an Undo puts another graph in place, the names stay
        const after = l.t && !l.mod && !l.wire && track(l.t)?.length > 1 && afterOf(l.t.node, l.t.param);
        return el('span', { className: 'tline' + (off ? ' off' : '') }, to,
          after ? el('button', { type: 'button', className: 'tafter' + (after !== 'hold' ? ' on' : ''), textContent: AFTER_SIGN[after], title: `After the last key ${AFTER_TEXT[after]}. Click to change`, tabIndex: -1, onclick: () => turnAfter(now()) }) : '',
          !l.mod && !l.wire && track(l.t) && portable(l.p) && l.t.node.type !== 'keys' && !locked() ? el('button', { type: 'button', className: 'tpull', textContent: '↰', title: 'Pull these keys off as a Keys node: one animation for more than one slider, or one that plays on a click', tabIndex: -1, onclick: () => io.editor().pullKeys(l.id, l.k) }) : '',
          !l.mod && !l.wire && l.t.node.type !== 'keys' && io.editor().conductor.can(l.id, l.k) ? el('button', { type: 'button', className: 'tpull tsend', textContent: '⇱', title: 'Send to Conductor: this movement becomes a channel there, with a wire back', tabIndex: -1, onclick: () => drives.send(l.id, l.k) }) : '',
          l.mod || l.wire ? '' : el('button', { type: 'button', className: 'tmute', title: off ? 'Let it move again' : 'Mute: the slider stands still', tabIndex: -1, onclick: () => mute(now(), !off) }));
      }));
    }
    paint();
  }
  function turnAfter(t) {
    if (locked()) return;
    setAfter(t.node, t.param, AFTERS[(AFTERS.indexOf(afterOf(t.node, t.param)) + 1) % AFTERS.length]);
    send(t); io.changed(); draw(); follow(true);
  }
  function mute(t, on) {
    if (locked()) return;
    setMute(t.node, t.param, on);
    if (t.param === STATE && io.moved(t.node)) io.rebuild();
    else if (track(t)) { send(t); if (on && !unbuilt(t) && !rewired(t)) io.say('set', { params: { [t.key]: t.node.params?.[t.param] ?? value(t) } }); }
    if (drives.of(t)) io.rebuild();
    io.changed(); draw(); io.redraw();
  }
  const diamond = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); };
  // The way between two keys, small, in the middle of them.
  function way(c, x, y, to) {
    c.beginPath(); c.moveTo(x - 5, y + 3);
    if (Array.isArray(to) || to.startsWith('ease')) { for (let i = 1; i <= 10; i++) c.lineTo(x - 5 + i, y + 3 - 6 * Math.min(1.4, Math.max(-0.4, wayAt(to, i / 10)))); } else if (to === 'constant') { c.lineTo(x + 5, y + 3); c.lineTo(x + 5, y - 3); } else if (to === 'linear') c.lineTo(x + 5, y - 3); else c.bezierCurveTo(x, y + 3, x, y - 3, x + 5, y - 3);
    c.stroke();
  }
  function paint() {
    if (box.hidden) return;
    const l = io.line(); from = l.from; seconds = l.seconds;
    paintMontage();
    const w = width(), h = lanes.length ? lanes[lanes.length - 1].y + lanes[lanes.length - 1].h : 0, dpr = devicePixelRatio || 1;
    canvas.style.height = h + 'px';
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineWidth = 1.2;
    const at = now();
    for (const r of lanes) {
      const y = r.y + r.h / 2;
      if (!r.t) {
        c.fillStyle = 'rgba(255,255,255,0.045)'; c.fillRect(0, r.y, w, r.h);
        c.fillStyle = 'rgba(255,255,255,0.35)';
        for (const f of new Set(r.list.flatMap((q) => (!q.wire && track(q.t) || []).map((k) => k.f)))) { diamond(c, X(f), y, 3); c.fill(); }
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        for (const f of new Set(r.inner.flat().map((k) => k.f))) { diamond(c, X(f), y, 3); c.stroke(); }
        continue;
      }
      if (r.wire) { // moved by a wire: the wave of a Modulate, else where it comes from
        const ed = io.editor(), src = ed.graph.nodes[r.wire.from[0]], wave = src?.type === 'modulate' && !src.bypass;
        c.globalAlpha = 0.55; c.strokeStyle = c.fillStyle = '#7bd88f';
        if (wave) drives.draw(c, drives.real(src.params || {}, src), ed.level.prefix + r.wire.from[0], from * 60, (from + seconds) * 60, PADX, w - 2 * PADX, r.y + 3, r.h - 6);
        else { const text = `wire from ${ed.def(r.wire.from[0])?.title || 'a node'} · ${r.wire.from[1]}`; c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle'; c.fillText(text, PADX, y); const x = PADX + c.measureText(text).width + 8; c.beginPath(); c.moveTo(x, y); c.lineTo(w - PADX, y); c.stroke(); }
        c.globalAlpha = 1; continue;
      }
      const tr = track(r.t), d = r.mod ? r.t.node.params || {} : !io.driven(r.id, r.k) && drives.of(r.t);
      c.globalAlpha = isMuted(r.t.node, r.t.param) ? 0.3 : 1;
      if (d) { c.strokeStyle = tr ? 'rgba(123,216,143,0.5)' : '#7bd88f'; drives.draw(c, drives.real(d, r.t.node), r.mod ? r.t.flat : drives.name(r.t), from * 60, (from + seconds) * 60, PADX, w - 2 * PADX, r.y + 3, r.h - 6); }
      if (!tr) continue;
      const first = tr[0].f, last = tr[tr.length - 1].f, after = afterOf(r.t.node, r.t.param), goes = after !== 'hold' && last > first;
      if (Array.isArray(r.p.v)) for (let x = PADX; x < w - PADX; x += 3) { c.fillStyle = css(value2(r.t, F(x))); c.fillRect(x, y - 4, 3, 8); } // a colour: what it is at every moment
      c.fillStyle = 'rgba(211,182,241,0.16)'; c.fillRect(X(first), y - 2, X(last) - X(first), 4);
      if (goes) { // what comes after the last key, again and again
        c.strokeStyle = c.fillStyle = 'rgba(211,182,241,0.4)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(last), y); c.lineTo(w - PADX, y); c.stroke(); c.setLineDash([]);
        const L = last - first, end = (from + seconds) * 60;
        if (X(first + L) - X(first) > 8) for (let n = Math.max(1, Math.floor((from * 60 - first) / L)); first + n * L < end; n++) for (const k of tr) {
          const f = first + n * L + (after === 'pingpong' && n % 2 ? last - k.f : k.f - first);
          if (f > last && f <= end) { diamond(c, X(f), y, 3); c.fill(); }
        }
      }
      tr.forEach((k, i) => {
        const b = tr[i + 1];
        if (r.p.jumps) { // a number that jumps (the scene of a Scenes): a block with its name, until the next key
          const x = X(k.f), to = b ? X(b.f) : w - PADX, name = sceneName(r.t.node, k.v, r.p.jumps);
          c.fillStyle = sceneColour(k.v); c.fillRect(x + 1, r.y + 2, Math.max(1, to - x - 2), r.h - 4);
          c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
          if (c.measureText(name).width < to - x - 16) c.fillText(name, x + 9, y);
        } else if (r.p.choice) { // a choice: its word, until the next key
          const x = X(k.f) + 8, room = (b ? X(b.f) : w - PADX) - x - 6;
          c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,0.7)';
          if (c.measureText(k.v).width < room) c.fillText(k.v, x, y);
        } else if (b && X(b.f) - X(k.f) > 30) {
          const m = (X(k.f) + X(b.f)) / 2;
          c.fillStyle = '#15171c'; c.fillRect(m - 8, y - 6, 16, 12);
          c.strokeStyle = 'rgba(255,255,255,0.55)'; way(c, m, y, k.to || 'smooth');
        }
      });
      for (const k of tr) {
        diamond(c, X(k.f), y, 5); c.fillStyle = picked.has(k) ? '#fff' : token('--keyframe'); c.fill();
        c.strokeStyle = k.f === at ? '#fff' : '#15171c'; c.stroke();
      }
    }
    c.globalAlpha = 1;
    c.fillStyle = token('--playhead'); c.fillRect(Math.round(X(Math.floor(io.frame()))) - 1, 0, 2, h);
    if (drag?.box) { const [x0, y0, x1, y1] = drag.box; c.fillStyle = 'rgba(255,255,255,0.08)'; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    if (drag?.keys && drag.moved) {
      const f = drag.grip.f, text = `${(f / 60).toFixed(2)} s · frame ${f}`, x = Math.min(w - 130, X(f) + 10);
      c.font = '10px ui-monospace, Consolas, monospace'; c.textBaseline = 'middle';
      c.fillStyle = '#0d0f14'; c.fillRect(x - 4, drag.y - 8, c.measureText(text).width + 8, 16); c.fillStyle = '#fff'; c.fillText(text, x, drag.y);
    }
    keybar();
  }

  // ---------------------------------------------------------------- the montage
  // The keys on "pick" of one Scenes: the one that is selected, else the first of this level, else of the whole project.
  // Nothing is kept beside those keys. A "pick" that a wire or a Drive moves, or that is muted or repeats, is no montage.
  const sceneName = (node, v, k = 'names') => String(node.params?.[k] || '').split(',')[Math.round(v)]?.trim() || 'scene ' + Math.round(v);
  const sceneColour = (v, light = 34) => `hsl(${(Math.round(v) * 67 + 205) % 360} 45% ${light}%)`;
  const row = $('t-montage'), strip = $('t-blocks');
  let montage = null, cutting = null; // { t, id, here }, and what is dragged: { i, edge, way, x, was, keys, moved }
  let layers = []; // every montage of the level that is open (and of the top level): a layer each, the row shows one of them
  function findMontage() {
    const ed = S.mode === 'graph' && S.graph ? io.editor() : null, all = [];
    for (const [prefix, g, here] of ed ? [[ed.level.prefix, ed.graph, true], ...(ed.level.path.length ? [['', S.graph, false]] : [])] : []) for (const [id, n] of Object.entries(g.nodes)) {
      if (n.type !== 'scenes' || n.bypass || afterOf(n, 'pick') !== 'hold' || g.wires.some((w) => w.to[0] === id && w.to[1] === PORT + 'pick')) continue;
      const t = targetIn(prefix, g, id, 'pick', S.page.library);
      if (awake(t) && !drives.of(t)) all.push({ t, id, here, off: here && ed.isIdle(id) });
    }
    montage = all.find((m) => m.here && m.id === ed.selected) || (montage && all.find((m) => m.id === montage.id && m.here === montage.here)) || all.find((m) => !m.off) || all[0] || null;
    layers = all.filter((m) => m.here);
    row.hidden = !montage;
    if (montage) { const { node } = montage.t; $('t-mname').textContent = node.name || defOf(node, S.page.library).title; syncTools(); syncLayers(); }
  }
  const lastStep = () => Math.round(io.duration() * 60);
  const fixed = () => montage.here && locked();
  // The node as a transition sees it, and the transition into every block: none into the first one, or into the same scene again.
  const nodeWay = () => {
    const { node } = montage.t, p = { ...Object.fromEntries(Object.entries(S.page.library.scenes.params).map(([k, q]) => [k, q.v])), ...node.params };
    const g = montage.here ? io.editor().graph : S.graph;
    return { transition: p.transition, duration: p.duration, angle: p.angle, pattern: g.wires.some((w) => w.to[0] === montage.id && w.to[1] === 'pattern') };
  };
  const waysOf = (keys) => { const n = nodeWay(); return keys.map((k, i) => (i && Math.round(k.v) !== Math.round(keys[i - 1].v) ? transitionOf(k.in, n) : { way: 'cut', seconds: 0, angle: 0 })); };
  // A scene that is shorter than the way into it would make the next one wait.
  const least = (keys) => waysOf(keys).map((q) => Math.max(6, Math.ceil(q.seconds * 60 - 1e-6)));
  function paintMontage() {
    if (!montage) return;
    const w = strip.clientWidth, h = strip.clientHeight, dpr = devicePixelRatio || 1, keys = cutting?.keys || track(montage.t);
    if (!w || !keys) return;
    if (strip.width !== Math.round(w * dpr) || strip.height !== Math.round(h * dpr)) { strip.width = Math.round(w * dpr); strip.height = Math.round(h * dpr); }
    const c = strip.getContext('2d'), XS = (f) => PADX + (f / 60 - from) / seconds * (w - 2 * PADX), f = now(), end = Math.max(lastStep(), Math.round((from + seconds) * 60));
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.font = '11px system-ui, sans-serif'; c.textBaseline = 'middle';
    const ways = waysOf(keys), all = blocksOf(keys, end), part = playRange(S.graph);
    all.forEach((b, i) => {
      const x0 = Math.max(0, XS(b.from)), x1 = Math.min(w, XS(b.to)), held = cutting?.moved && !cutting.edge && cutting.i === i, mine = !cutting && chosen === b.from;
      if (x1 <= x0) return;
      c.fillStyle = sceneColour(b.v, held ? 50 : f >= b.from && f < b.to ? 42 : 32);
      c.beginPath(); c.roundRect(x0 + 1, 3, Math.max(1, x1 - x0 - 2), h - 6, 4); c.fill();
      if (held || mine) { c.strokeStyle = mine ? token('--accent') : '#fff'; c.lineWidth = 1.5; c.stroke(); }
      // The transition into it: what is left of the scene before it, up to where this one is alone.
      const way = ways[i], over = Math.min(XS(b.from + way.seconds * 60) - XS(b.from), x1 - x0);
      if (over > 1) {
        c.save(); c.beginPath(); c.roundRect(x0 + 1, 3, Math.max(1, x1 - x0 - 2), h - 6, 4); c.clip();
        const old = sceneColour(all[i - 1].v, 32);
        if (way.way === 'fade') { const g = c.createLinearGradient(x0, 0, x0 + over, 0); g.addColorStop(0, old); g.addColorStop(1, sceneColour(b.v, 32)); c.fillStyle = g; c.fillRect(x0, 0, over, h); }
        else { c.fillStyle = old; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + over, 0); c.lineTo(x0, h); c.closePath(); c.fill(); }
        c.strokeStyle = keys[i].in ? '#fff' : 'rgba(255,255,255,0.4)'; c.lineWidth = 1; c.setLineDash(way.way === 'pattern' ? [2, 3] : []);
        c.beginPath(); c.moveTo(x0 + over, 3); c.lineTo(x0, h - 3); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillRect(x0 + over - 1, 6, 2, h - 12); // its end, to drag
        c.restore();
      }
      const name = sceneName(montage.t.node, b.v) + (keys[i].start > 0 ? ` · from ${+keys[i].start.toFixed(2)} s` : '') + (volumeOf(keys[i]) !== 1 ? ` · ${Math.round(volumeOf(keys[i]) * 100)} %` : ''), long = `${+((b.to - b.from) / 60).toFixed(2)} s`, a = c.measureText(name).width, off = over > 1 && a + over + 16 < x1 - x0 ? over : 0, room = x1 - x0 - 16 - off; // (after the transition, when that fits)
      c.fillStyle = '#fff'; if (a < room) c.fillText(name, x0 + 8 + off, h / 2);
      c.fillStyle = 'rgba(255,255,255,0.65)'; if (a + 12 + c.measureText(long).width < room) c.fillText(long, x1 - 8 - c.measureText(long).width, h / 2);
    });
    paintMarks(c, XS, w, h);
    if (part) { c.fillStyle = 'rgba(13,15,20,0.6)'; c.fillRect(0, 0, XS(part[0]), h); c.fillRect(XS(part[1]), 0, w, h); } // what does not play
    c.fillStyle = token('--playhead'); c.fillRect(Math.round(XS(Math.floor(io.frame()))) - 1, 0, 2, h);
  }
  // What lies under the cursor: the cut in front of a block (edge), the end of the transition into it (way), that
  // transition itself (into), or the block.
  function blockAt(e) {
    const r = strip.getBoundingClientRect(), per = (r.width - 2 * PADX) / seconds / 60, f = (e.clientX - r.left - PADX) / per + from * 60, keys = track(montage.t), b = blocksOf(keys, Math.max(lastStep(), f + 1));
    const near = b.map((q, i) => [i, Math.abs(q.from - f) * per]).filter(([i, d]) => i && d <= 6).sort((p, q) => p[1] - q[1])[0];
    if (near) return { f, i: near[0], edge: true };
    const i = Math.max(0, b.findIndex((q) => f < q.to)), long = waysOf(keys)[i].seconds * 60;
    return { f, i, edge: false, way: long > 0 && Math.abs(b[i].from + long - f) * per <= 5, into: long > 0 && f < b[i].from + long };
  }
  const putRow = (keys) => { setTrack(montage.t.node, 'pick', keys); send(montage.t); };
  strip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !montage) return;
    e.preventDefault(); strip.focus({ preventScroll: true }); strip.setPointerCapture(e.pointerId);
    cutting = { ...blockAt(e), x: e.clientX, was: track(montage.t), moved: false };
    cutting.n = cutting.i;
    cutting.slip = e.altKey && !cutting.edge && !cutting.way; // Alt: another part of its film, the clip stays where it is
  });
  strip.addEventListener('pointermove', (e) => {
    if (!montage) return;
    if (!cutting) { const at = blockAt(e); strip.style.cursor = fixed() ? 'pointer' : at.edge || at.way ? 'ew-resize' : at.into ? 'pointer' : 'grab'; return; }
    const d = cutting, by = (e.clientX - d.x) / (strip.clientWidth - 2 * PADX) * seconds * 60;
    if (fixed() || !d.moved && Math.abs(e.clientX - d.x) < 4) return;
    d.moved = true;
    const end = Math.max(lastStep(), d.was[d.was.length - 1].f);
    if (d.slip) { // dragged to the right, the clip starts earlier in its film (as slip does in a film editor)
      d.keys = d.was.map((k, i) => (i === d.n ? { ...k, start: Math.max(0, +((k.start ?? 0) - by / 60).toFixed(3)) } : k)); putRow(d.keys); strip.style.cursor = 'ew-resize';
    }
    else if (d.edge) { d.keys = moveCut(d.was, d.n, snap(d.was[d.n].f + by, e.ctrlKey), end, { ripple: e.shiftKey, least: least(d.was) }); putRow(d.keys); }
    else if (d.way) { // longer or shorter, up to where the next scene comes
      const b = blocksOf(d.was, end)[d.n], long = Math.round(Math.min(b.to - b.from, Math.max(0, waysOf(d.was)[d.n].seconds * 60 + by)));
      d.keys = d.was.map((k, i) => (i === d.n ? { ...k, in: { ...k.in, duration: +(long / 60).toFixed(4) } } : k)); putRow(d.keys); drawCut();
    }
    else { // the place where the middle of the block comes to lie among the others
      const b = blocksOf(d.was, end), mid = (b[d.n].from + b[d.n].to) / 2 + by;
      let at = 0, f = 0;
      b.forEach((q, i) => { if (i === d.n) return; const long = q.to - q.from; if (mid > f + long / 2 + (b[d.n].to - b[d.n].from) / 2) at++; f += long; });
      d.i = at; d.keys = moveBlock(d.was, d.n, at, end); strip.style.cursor = 'grabbing';
    }
    paint();
  });
  function letGo(keep) {
    const d = cutting; cutting = null;
    if (!d || !montage) return;
    if (!d.moved) { if (!keep) return; if ((d.edge || d.way || d.into) && !fixed()) openCut(d.n); else { chosen = blocksOf(d.was, lastStep())[d.n].from; io.seek(chosen); paint(); } return; }
    const same = JSON.stringify(d.keys) === JSON.stringify(d.was);
    if (!keep || same) { if (d.edge || d.way) putRow(d.was); drawCut(); paint(); return; }
    putRow(d.keys); io.changed(); draw(); follow(true);
  }
  // ---------------------------------------------------------------- editing it as a film editor does
  // The block that was clicked last (the step it starts at), for Delete. Cuts with C at the playhead, the arrows go
  // from cut to cut. What changes the length of the whole (Delete, a new clip) changes the length of the project.
  let chosen = null;
  const chosenIndex = () => { const b = blocksOf(track(montage.t), lastStep()); const i = b.findIndex((q) => q.from === chosen); return i >= 0 ? i : b.findIndex((q) => now() >= q.from && now() < q.to); };
  function edited(keys, by = 0) {
    putRow(keys);
    if (by) io.setLength((lastStep() + by) / 60);
    io.changed(); draw(); follow(true);
  }
  // C (or Ctrl+K): cut at the playhead. Delete: the clip away and the gap closed. Shift+Delete: the clip before
  // takes its place. Left and right: to the cut before or after the playhead.
  function rowKey(e) {
    const k = e.key.toLowerCase(), keys = track(montage.t), end = lastStep();
    if (e.altKey || e.metaKey) return false;
    if (k === 'arrowleft' || k === 'arrowright') {
      if (e.ctrlKey || e.shiftKey) return false;
      const to = cutNear(keys, now(), end, k === 'arrowleft' ? -1 : 1);
      if (to !== null) { chosen = to < end ? to : chosen; io.seek(Math.min(to, end - 1)); paint(); }
      return true;
    }
    if (fixed()) return false;
    if (k === 'c' && !e.ctrlKey || k === 'k' && e.ctrlKey) {
      const got = splitAt(keys, now(), end);
      if (got) { chosen = now(); edited(got); }
      return true;
    }
    if (k === 'delete' || k === 'backspace') {
      const got = dropBlock(keys, chosenIndex(), end, { close: !e.shiftKey });
      if (got) { chosen = null; edited(got.keys, -got.by); }
      return true;
    }
    return false;
  }
  // A film or a picture dropped on the row: a node of its own into a free input of the Scenes, and a clip of it at the
  // cut nearest to where it was dropped. A film is as long as it is (at most 10 s), a picture 2 s.
  async function dropOnRow(file, x) {
    if (!montage || fixed()) return false;
    const r = strip.getBoundingClientRect(), f = (x - r.left - PADX) / (r.width - 2 * PADX) * seconds * 60 + from * 60;
    const film = /^video\//.test(file.type), got = await io.addClip(montage, file, film ? 'filmin' : 'image');
    if (!got) return false;
    const long = film ? Math.min(10, got.seconds || 3) * 60 : 120, keys = track(montage.t);
    const beat = marks()?.beats || [], fits = beat.length > 1 && snapping() ? Math.max(1, Math.round(long / ((beat[beat.length - 1] - beat[0]) / (beat.length - 1)))) * ((beat[beat.length - 1] - beat[0]) / (beat.length - 1)) : long; // (as many whole beats as come nearest)
    // On a layer over another one the clip is laid where it was dropped (on the beat with the magnet), over what is there; the lowest row makes room.
    const over = layers.indexOf(layers.find((m) => m.id === montage.id)) > 0, at = over ? snap(f, false) : f;
    const put = over ? { ...placeBlock(keys, at, got.slot, fits, lastStep(), film ? { start: 0 } : {}), by: 0 } : insertBlock(keys, f, got.slot, fits, lastStep(), film ? { start: 0 } : {});
    chosen = put.at; edited(put.keys, put.by);
    io.seek(put.at);
    return true;
  }
  // ---------------------------------------------------------------- on the beat
  // The beats, bars and parts of the sound on the level of the montage (io.marks): a cut that is dragged near one
  // lands on it (Ctrl: not). The magnet is on until it is switched off (UI.snap).
  const marks = () => (montage ? io.marks?.(montage) || null : null);
  const snapping = () => UI.snap !== false;
  function snap(f, off = false) {
    const m = marks();
    if (!m || off || !snapping()) return f;
    const per = (strip.clientWidth - 2 * PADX) / seconds / 60, near = [...m.beats, ...m.parts].reduce((a, x) => (Math.abs(x - f) < Math.abs(a - f) ? x : a), Infinity);
    return Math.abs(near - f) * per <= 7 ? near : f;
  }
  // A new clip every few beats (or every bar, every part) over the whole row, the sources one after another: first in
  // the order the row has them, then the other inputs that are wired. Each source goes on in its own time where it was
  // the time before (start), so a film is not seen from its beginning again and again.
  function fillOn(every) {
    const m = marks(), end = lastStep();
    if (!m || fixed()) return false;
    const at = every === 'part' ? m.parts : every === 'bar' ? m.bars : m.beats.filter((_, i) => i % every === 0);
    const steps = [0, ...at.filter((f) => f >= LEAST && f <= end - LEAST)];
    const g = montage.here ? io.editor().graph : S.graph, wired = Array.from({ length: 8 }, (_, i) => i).filter((i) => g.wires.some((w) => w.to[0] === montage.id && w.to[1] === 'scene' + i));
    const order = [...new Set([...track(montage.t).map((k) => Math.round(k.v)), ...wired])].filter((i) => wired.includes(i));
    if (!order.length || steps.length < 2) return false;
    const used = {}, keys = steps.map((f, n) => { const v = order[n % order.length], start = used[v] || 0; used[v] = start + ((steps[n + 1] ?? end) - f) / 60; return { f, v, to: 'constant', start: +start.toFixed(4) }; });
    chosen = null; edited(keys);
    return true;
  }
  const LEAST = 6;
  function openFill() {
    closeCut(); closeCurve();
    const m = marks();
    const box = el('div', { className: 'curvepop cutpop', id: 't-fillpop' });
    const shut = () => { box.remove(); removeEventListener('pointerdown', away, true); };
    const away = (e) => { if (!box.contains(e.target) && e.target !== $('t-fill')) shut(); };
    const choices = m ? [[1, 'every beat'], [2, 'every 2'], [4, 'every 4'], ...(m.bars.length ? [['bar', 'every bar']] : []), ...(m.parts.length ? [['part', 'every part']] : [])] : [];
    box.append(el('b', { textContent: 'Fill the row on the beats' }), m ? el('span', { className: 'seg' }, ...choices.map(([k, text]) => el('button', { type: 'button', textContent: text, onclick: () => { fillOn(k); shut(); } })))
      : el('p', { textContent: 'Add an Audio In with a song and a Beat (or a Sections) behind it: its beats show in the row.' }));
    document.body.append(box);
    const r = $('t-fill').getBoundingClientRect();
    box.style.left = Math.max(6, r.left) + 'px'; box.style.top = Math.max(6, r.top - box.offsetHeight - 8) + 'px';
    addEventListener('pointerdown', away, true);
  }
  // The volume of the sound of the chosen clip (key.volume), times the volume of its Film In: one film can be loud in one clip and soft in another.
  function openVolume() {
    closeCut(); closeCurve(); $('t-fillpop')?.remove();
    const keys = track(montage.t), i = chosenIndex();
    if (!keys || i < 0) return;
    const box = el('div', { className: 'curvepop cutpop', id: 't-volpop' }), was = volumeOf(keys[i]);
    const shut = () => { box.remove(); removeEventListener('pointerdown', away, true); };
    const away = (e) => { if (!box.contains(e.target) && e.target !== $('t-vol')) shut(); };
    const out = el('span', { textContent: Math.round(was * 100) + ' %' });
    const range = el('input', { type: 'range', min: 0, max: 2, step: 0.05, value: was, oninput: () => { out.textContent = Math.round(range.value * 100) + ' %'; }, onchange: () => { const got = setVolume(track(montage.t), i, +range.value); if (got) edited(got); } });
    box.append(el('b', { textContent: `Volume of this clip (${sceneName(montage.t.node, Math.round(keys[i].v))})` }), range, out,
      el('p', { textContent: 'Times the "volume" of its Film In. 100 % is as the film is; a Film In at volume 0 stays silent.' }));
    document.body.append(box);
    const r = $('t-vol').getBoundingClientRect();
    box.style.left = Math.max(6, r.left) + 'px'; box.style.top = Math.max(6, r.top - box.offsetHeight - 8) + 'px';
    addEventListener('pointerdown', away, true);
  }
  $('t-vol').onclick = () => { if (montage && !fixed()) openVolume(); };
  $('t-snap').onclick = () => { UI.snap = !snapping(); io.keepUI(); paint(); syncTools(); };
  $('t-fill').onclick = openFill;
  function syncTools() { const m = marks(); $('t-snap').classList.toggle('on', !!m && snapping()); $('t-snap').hidden = $('t-fill').hidden = !m; }
  // The beats over the clips: a thin line at every beat, a longer one at every bar, the parts at the top.
  function paintMarks(c, XS, w, h) {
    const m = marks();
    if (!m || !snapping()) return;
    const per = (w - 2 * PADX) / seconds / 60, bars = new Set(m.bars), dense = m.beats.length > 1 && (m.beats[1] - m.beats[0]) * per < 5;
    for (const f of m.beats) { if (dense && !bars.has(f)) continue; const x = Math.round(XS(f)); if (x < 0 || x > w) continue; c.fillStyle = bars.has(f) ? 'rgba(221,255,117,0.7)' : 'rgba(255,255,255,0.28)'; c.fillRect(x, bars.has(f) ? 0 : h - 7, 1, bars.has(f) ? 5 : 7); }
    for (const f of m.parts) { const x = Math.round(XS(f)); c.fillStyle = token('--accent'); c.fillRect(x - 1, 0, 2, 4); }
  }
  const rowAt = (x, y) => { if (!montage || row.hidden) return false; const r = row.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top - 6 && y <= r.bottom + 6; };

  // Twice on a scene: only that one plays, and again: everything.
  strip.addEventListener('dblclick', (e) => {
    if (!montage) return;
    const at = blockAt(e), b = blocksOf(track(montage.t), lastStep())[at.i], had = playRange(S.graph);
    if (at.edge || at.way || at.into) return;
    io.setRange(had && had[0] === b.from && had[1] === b.to ? null : [b.from, b.to]);
  });
  // The steps where a scene begins, for what wants to lie on them.
  const cuts = () => (montage ? track(montage.t).slice(1).map((k) => k.f) : []);

  // The transition of one cut, in a small window over it: what the node says, or its own. It goes with the scene it
  // leads to. Only what was changed here is kept (key.in), the rest goes on following the node.
  let cut = null; // { f, box, away, esc }
  const WAYS = { '': 'As the node', cut: 'Cut', fade: 'Fade', wipe: 'Wipe', iris: 'Iris', dissolve: 'Dissolve', luma: 'Luma' };
  // (a matte of its own: "pattern" when a picture is wired into it, so one cut can go along it and the others not)
  const waysHere = (n) => (n.pattern ? { ...WAYS, pattern: 'Matte' } : WAYS);
  function closeCut() { if (!cut) return; const was = cut; cut = null; was.box.remove(); removeEventListener('pointerdown', was.away, true); removeEventListener('keydown', was.esc, true); }
  function openCut(i) {
    closeCut(); closeCurve();
    const box = el('div', { className: 'curvepop cutpop', id: 't-cut' });
    document.body.append(box);
    cut = { f: track(montage.t)[i].f, box,
      away: (e) => { if (!box.contains(e.target) && e.target !== strip) closeCut(); },
      esc: (e) => { if (e.key === 'Escape' && !box.contains(document.activeElement?.closest?.('.editing') || null)) { closeCut(); e.stopPropagation(); e.preventDefault(); } } };
    addEventListener('pointerdown', cut.away, true); addEventListener('keydown', cut.esc, true);
    drawCut();
  }
  function drawCut() {
    if (!cut) return;
    const keys = montage && track(montage.t), i = keys ? keys.findIndex((k) => k.f === cut.f) : -1;
    if (i < 1 || fixed()) { closeCut(); return; } // (that cut is gone: an Undo, another project)
    const n = nodeWay(), b = blocksOf(keys, lastStep())[i], most = Math.max(0.1, (b.to - b.from) / 60), q = transitionOf(keys[i].in, n), name = (k) => sceneName(montage.t.node, k.v);
    // At the moment of the click the graph can be another one (an Undo): the key is looked up again.
    const put = (change, done = true) => {
      const list = track(montage.t), at = list.findIndex((k) => k.f === cut.f), own = { ...list[at].in, ...change };
      for (const k of Object.keys(own)) if (own[k] === undefined) delete own[k];
      putRow(list.map((k, j) => { if (j !== at) return k; const { in: _, ...rest } = k; return Object.keys(own).length ? { ...rest, in: own } : rest; }));
      paint(); if (done) { io.changed(); drawCut(); }
    };
    const kind = keys[i].in?.transition || '';
    const rows = [el('b', { textContent: `${name(keys[i - 1])} → ${name(keys[i])}` }),
      el('span', { className: 'seg', title: 'How it goes from one scene to the other' }, ...Object.entries(waysHere(n)).map(([k, text]) => el('button', { type: 'button', textContent: text, className: k === kind ? 'on' : '',
        onclick: () => put(k ? { transition: k } : { transition: undefined, duration: undefined, angle: undefined }) })))];
    if ((kind || n.transition) !== 'cut') {
      const num = (k, help, value, base, range, limit) => io.valueRow({ name: k, help, value, base, range, put: (v) => put({ [k]: Math.min(limit[1], Math.max(limit[0], v)) }, false), done: () => { io.changed(); drawCut(); } });
      rows.push(num('duration', 'seconds from one scene to the other. At most as long as the scene it leads to', +(keys[i].in?.duration ?? n.duration), n.duration, [0, Math.min(most, Math.max(2, q.seconds))], [0, most]));
      if (q.way === 'wipe') rows.push(num('angle', 'where the wipe goes, in degrees: 0 is to the right, 90 down', q.angle, n.angle, [-180, 180], [-180, 180]));
      if (q.way === 'pattern') rows.push(el('p', { textContent: 'Goes along the picture on "pattern": where it is light the new scene comes first' }));
      if (q.way === 'iris') rows.push(el('p', { textContent: 'Opens from the middle' }));
      if (q.way === 'dissolve') rows.push(el('p', { textContent: 'Grain by grain' }));
      if (q.way === 'luma') rows.push(el('p', { textContent: 'Where the new scene is light it comes first' }));
    }
    cut.box.replaceChildren(...rows);
    const r = strip.getBoundingClientRect(), x = r.left + PADX + (cut.f / 60 - from) / seconds * (r.width - 2 * PADX);
    cut.box.style.left = Math.max(6, Math.min(innerWidth - cut.box.offsetWidth - 6, x - cut.box.offsetWidth / 2)) + 'px';
    cut.box.style.top = Math.max(6, r.top - cut.box.offsetHeight - 8) + 'px';
  }
  strip.addEventListener('pointerup', () => letGo(true)); strip.addEventListener('pointercancel', () => letGo(false));
  strip.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cutting) { letGo(false); e.preventDefault(); e.stopPropagation(); return; }
    if (montage && !cutting && rowKey(e)) { e.preventDefault(); e.stopPropagation(); }
  });
  // Layers: a chip for every montage of this level (click: the row shows that one), and + for a new layer on top.
  function syncLayers() {
    const box = $('t-layers');
    if (!box) return;
    const many = layers.length > 1;
    box.replaceChildren(...(many ? layers.map((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mtool mlayer' + (m === montage || (m.id === montage?.id && montage.here) ? ' on' : ''); b.textContent = String(i + 1); b.tabIndex = -1;
      b.title = `Layer ${i + 1}: ${m.t.node.name || 'Scenes'}${i ? ', over the layer below' : ', the lowest'}. Click to edit its clips`; b.onclick = () => { io.editor().select(m.id); findMontage(); paint(); }; return b; }) : []));
    const add = $('t-layer');
    add.hidden = !montage?.here || fixed();
    add.disabled = layers.length >= 4;
    add.title = layers.length >= 4 ? 'At most four layers' : 'A new layer over this film: a Scenes of its own on top, through a Blend. Its empty places are clear, so the layer below shows';
  }
  $('t-layer').onclick = () => { if (montage?.here && layers.length < 4) io.addLayer(montage); };
  $('t-mname').onclick = () => { const ed = io.editor(), { id, here } = montage; if (!here) ed.leave(0); ed.focus(here ? ed.level.prefix + id : id); };
  new ResizeObserver(paint).observe(strip);

  const value2 = (t, f) => { const v = valueAt(liveTrack(t.node, t.param), f); return typeof v === 'string' ? rgb(v) : v; };
  // What is selected, above the tracks, with the way from those keys to the next ones.
  function keybar() {
    const list = [...picked], text = list.length ? (list.length === 1 ? '1 key' : list.length + ' keys') : 'Drag a key, drag a box around keys, double click for a new one';
    bar.classList.toggle('some', list.length > 0);
    if ($('t-count').textContent !== text) $('t-count').textContent = text;
    for (const b of $('t-ease').children) b.classList.toggle('on', list.length > 0 && list.every((k) => (Array.isArray(k.to) ? 'curve' : k.to || 'smooth') === b.dataset.to));
  }
  const owners = (keys) => lanes.filter((l) => l.t && !l.wire && track(l.t)?.some((k) => keys.has(k)));
  function setWay(keys, to, done = true) {
    for (const k of keys) if (to === 'smooth') delete k.to; else k.to = Array.isArray(to) ? [...to] : to;
    for (const l of owners(keys)) send(l.t);
    if (done) io.changed();
    paint(); follow(true);
  }

  // ---------------------------------------------------------------- the curve between two keys
  // A small window over the sign between two keys: the named ways, and a curve with two handles for who wants
  // it exactly. The line may go past the keys (up to half of the way), and comes back to them.
  let curve = null;
  const CW = 176, CH = 150, IN = 14;
  const cx = (v) => IN + v * (CW - 2 * IN), cy = (v) => CH - IN - (v + 0.5) / 2 * (CH - 2 * IN);
  function closeCurve() { if (!curve) return; const was = curve; curve = null; was.box.remove(); removeEventListener('pointerdown', was.away, true); removeEventListener('keydown', was.esc, true); }
  function openCurve(keys, x, y) {
    closeCurve();
    const cv = el('canvas', { width: CW * 2, height: CH * 2 }), line = el('div', { className: 'cnums' });
    cv.style.cssText = `width:${CW}px;height:${CH}px`;
    const names = el('div', { className: 'seg' }, ...EASES.map((to) => el('button', { type: 'button', textContent: to[0].toUpperCase() + to.slice(1), onclick: () => { setWay(new Set(curve.keys), to); drawCurve(); } })));
    const box = el('div', { className: 'curvepop', id: 't-curve' }, names, cv, line);
    document.body.append(box);
    curve = { keys: [...keys], box, cv, line, names,
      away: (e) => { if (!box.contains(e.target)) closeCurve(); },
      esc: (e) => { if (e.key === 'Escape') { closeCurve(); e.stopPropagation(); e.preventDefault(); } } };
    box.style.left = Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, x - box.offsetWidth / 2)) + 'px';
    box.style.top = Math.max(6, y - box.offsetHeight - 14) + 'px';
    addEventListener('pointerdown', curve.away, true); addEventListener('keydown', curve.esc, true);
    let hold = -1;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - IN) / (CW - 2 * IN), (CH - IN - (e.clientY - r.top)) / (CH - 2 * IN) * 2 - 0.5]; };
    cv.onpointerdown = (e) => {
      if (e.button !== 0) return;
      const [px, py] = at(e), h = handlesOf(curve.keys[0].to), off = (i) => Math.hypot(h[i] - px, (h[i + 1] - py) / 2);
      hold = off(0) <= off(2) ? 0 : 2; cv.setPointerCapture(e.pointerId); cv.onpointermove(e);
    };
    cv.onpointermove = (e) => {
      if (hold < 0 || !curve) return;
      const [px, py] = at(e), h = [...handlesOf(curve.keys[0].to)];
      h[hold] = +Math.min(1, Math.max(0, px)).toFixed(3); h[hold + 1] = +Math.min(1.5, Math.max(-0.5, py)).toFixed(3);
      setWay(new Set(curve.keys), h, false); drawCurve();
    };
    cv.onpointerup = cv.onpointercancel = () => { if (hold >= 0) { hold = -1; io.changed(); } };
    drawCurve();
  }
  function drawCurve() {
    if (!curve) return;
    const to = curve.keys[0].to || 'smooth', h = handlesOf(to), c = curve.cv.getContext('2d');
    for (const [i, b] of [...curve.names.children].entries()) b.classList.toggle('on', EASES[i] === to);
    c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, CW, CH);
    c.strokeStyle = 'rgba(255,255,255,0.14)'; c.lineWidth = 1; c.strokeRect(cx(0), cy(1), cx(1) - cx(0), cy(0) - cy(1));
    c.strokeStyle = token('--keyframe'); c.lineWidth = 2; c.beginPath(); c.moveTo(cx(0), cy(0));
    for (let i = 1; i <= 60; i++) c.lineTo(cx(i / 60), cy(i === 60 && to !== 'constant' ? 1 : wayAt(to, i / 60)));
    if (to === 'constant') c.lineTo(cx(1), cy(1));
    c.stroke();
    if (to !== 'constant') for (const i of [0, 2]) {
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(cx(i / 2), cy(i / 2)); c.lineTo(cx(h[i]), cy(h[i + 1])); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx(h[i]), cy(h[i + 1]), 4.5, 0, 7); c.fill();
    }
    curve.line.textContent = to === 'constant' ? 'waits, and jumps at the next key' : h.map((v) => +v.toFixed(2)).join('  ');
  }
  const canBend = (k) => lanes.some((l) => l.t && !l.wire && !l.p?.choice && track(l.t)?.slice(0, -1).includes(k));
  const place = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function hit(x, y) {
    const l = lanes.find((q) => y >= q.y && y < q.y + q.h);
    if (!l) return {};
    const near = (f) => Math.abs(X(f) - x) <= 7;
    if (!l.t) { const keys = l.list.flatMap((q) => (!q.wire && track(q.t)) || []).filter((k) => near(k.f)); return { l, keys: keys.length ? keys : null }; }
    if (l.wire) return { l };
    const tr = track(l.t) || [], k = tr.filter((q) => near(q.f)).sort((a, b) => Math.abs(X(a.f) - x) - Math.abs(X(b.f) - x))[0];
    if (k) return { l, keys: [k] };
    const i = l.p?.choice ? -1 : tr.findIndex((q, j) => tr[j + 1] && X(tr[j + 1].f) - X(q.f) > 30 && Math.abs((X(q.f) + X(tr[j + 1].f)) / 2 - x) <= 9);
    return { l, way: i >= 0 ? tr[i] : null };
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    const [x, y] = place(e), h = hit(x, y);
    // The sign between two keys: its curve. A sign of the selection stands for all of it.
    if (h.way && !locked()) {
      if (!picked.has(h.way)) { picked = new Set([h.way]); paint(); }
      const i = track(h.l.t).indexOf(h.way), r = canvas.getBoundingClientRect();
      openCurve([h.way, ...[...picked].filter((k) => k !== h.way && canBend(k))], r.left + (X(h.way.f) + X(track(h.l.t)[i + 1].f)) / 2, r.top + h.l.y);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (h.keys) {
      if (e.shiftKey) { const on = h.keys.every((k) => picked.has(k)); h.keys.forEach((k) => (on ? picked.delete(k) : picked.add(k))); }
      else if (!h.keys.every((k) => picked.has(k))) picked = new Set(h.keys);
      if (picked.has(h.keys[0]) && !locked()) drag = { keys: [...picked].map((k) => [k, k.f]), grip: h.keys[0], x, y, moved: false };
    } else {
      const add = e.shiftKey ? new Set(picked) : new Set();
      picked = new Set(add); drag = { box: [x, y, x, y], add, x, y };
    }
    paint();
  });
  canvas.addEventListener('pointermove', (e) => {
    const [x, y] = place(e);
    if (!drag) { const h = hit(x, y); canvas.style.cursor = h.keys ? 'ew-resize' : h.way ? 'pointer' : 'default'; return; }
    if (drag.keys) {
      if (!drag.moved && Math.abs(x - drag.x) < 3) return;
      drag.moved = true;
      const lowest = Math.min(...drag.keys.map(([, f]) => f)), by = Math.max(-lowest, Math.round((x - drag.x) / (width() - 2 * PADX) * seconds * 60));
      for (const [k, f] of drag.keys) k.f = f + by;
      for (const l of owners(new Set(drag.keys.map(([k]) => k)))) { track(l.t).sort((a, b) => a.f - b.f); send(l.t); }
      follow(true);
    } else {
      drag.box = [drag.x, drag.y, x, y];
      const x0 = Math.min(x, drag.x), x1 = Math.max(x, drag.x), y0 = Math.min(y, drag.y), y1 = Math.max(y, drag.y);
      picked = new Set(drag.add);
      for (const l of lanes) if (l.t && !l.wire && l.y + l.h / 2 >= y0 && l.y + l.h / 2 <= y1) for (const k of track(l.t) || []) if (X(k.f) >= x0 - 3 && X(k.f) <= x1 + 3) picked.add(k);
    }
    paint();
  });
  const drop = () => {
    const d = drag; drag = null;
    if (d?.moved) {
      // Dropped on another key of the same slider: the one that was moved stays.
      const mine = new Set(d.keys.map(([k]) => k));
      for (const l of owners(mine)) {
        const tr = track(l.t);
        setTrack(l.t.node, l.t.param, tr.filter((k) => mine.has(k) || !tr.some((q) => mine.has(q) && q.f === k.f)));
        send(l.t);
      }
      io.changed(); draw(); follow(true);
    } else paint();
  };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('dblclick', (e) => {
    const [x, y] = place(e), h = hit(x, y);
    if (!h.l?.t || h.l.mod || h.l.wire || h.keys || h.way || locked()) return;
    const f = F(x);
    put(h.l.t, tidy(value(h.l.t, f) ?? h.l.p.v), f);
    picked = new Set([keyAt(track(h.l.t), f)]); io.changed(); draw(); follow(true);
  });
  function remove() {
    for (const l of owners(picked)) clear(l.t, track(l.t).filter((k) => !picked.has(k)));
    picked.clear(); io.changed(); draw(); io.redraw();
  }
  function copy() {
    const list = owners(picked).map((l) => ({ id: l.id, k: l.k, keys: track(l.t).filter((k) => picked.has(k)).map((k) => ({ ...k })) }));
    if (list.length) clip = { first: Math.min(...list.flatMap((r) => r.keys.map((k) => k.f))), list, one: new Set(list.map((r) => r.id)).size === 1 };
  }
  // At the current time, on the sliders they came from; copied from one node, on the same sliders of the node that is selected now.
  function paste() {
    if (!clip || locked()) return;
    const ed = io.editor(), f = now(), next = new Set();
    for (const r of clip.list) {
      const id = clip.one && ed.selected ? ed.selected : r.id, t = keyable(ed.def(id)?.params?.[r.k]) && io.target(id, r.k);
      if (!t) continue;
      for (const k of r.keys) { const made = putKey(t.node, t.param, f + k.f - clip.first, k.v); if (k.to) made.to = Array.isArray(k.to) ? [...k.to] : k.to; else delete made.to; if (k.in) made.in = { ...k.in }; next.add(made); }
      send(t);
    }
    if (!next.size) return;
    picked = next; io.changed(); draw(); io.redraw();
  }
  canvas.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
    if ((key === 'delete' || key === 'backspace') && picked.size && !locked()) remove();
    else if (ctrl && key === 'c') copy();
    else if (ctrl && key === 'v') paste();
    else if (ctrl && key === 'a') { picked = new Set(lanes.flatMap((l) => (l.t && !l.wire && track(l.t)) || [])); paint(); }
    else if (key === 'escape') { picked.clear(); paint(); }
    else return;
    e.preventDefault(); e.stopPropagation();
  });
  for (const b of $('t-ease').children) b.onclick = () => {
    if (!picked.size || locked()) return;
    if (b.dataset.to !== 'curve') { setWay(picked, b.dataset.to); return; }
    const list = [...picked].filter(canBend), r = b.getBoundingClientRect();
    if (list.length) openCurve(list, r.left + r.width / 2, r.top);
  };
  for (const b of $('t-which').children) b.onclick = () => { UI.tracksAll = b.dataset.which === 'all'; if (!UI.motion) UI.tracks = true; io.keepUI(); draw(); };
  $('t-keys').onclick = () => { UI.tracks = UI.tracks === false; io.keepUI(); draw(); };
  new ResizeObserver(paint).observe(canvas);

  // The window over a cut or a key is a popup of the studio (studio/away.js).
  const popOpen = () => !!(cut || curve), closePops = () => { closeCut(); closeCurve(); };
  return { popOpen, closePops, value, stateNow, watch, write, keyAt: put, finish, lend, stopped, track, awake, controls, headControl, fresh, also, keyUnder, keyNode, follow, draw, paint, keyable, cuts, dropOnRow, rowAt };
}
