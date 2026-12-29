// bbops live studio — the States view of the context panel: a Director as boxes and arrows (CONCEPT.md, "Events are
// values with a label": the Director is also the small state machine).
//
// The states of the Director are boxes, its cues are arrows between them, with what makes them go written on them. The
// state it is in now is lit, and the arrow that just fired flashes (the page says so: "signals" in runtime/src/studio.js).
// Drag from one box to another to make a cue; shift+click an arrow to take it away. The lines of text on the node stay
// the truth: this view reads them and writes them, nothing else.
//
//   const view = createStates(root, { level, library, select, setCues });
//   view.show(on)          drawn while the panel shows it
//   view.follow(id)        the selected node (a Director is shown; else the first one on this level)
//   view.heard(signals)    what the page said: { frame, nodes: { id: { state, cue, step } }, comps: { Comp node: { frame, nodes } } }
//
// A Comp node on this level shows a comp that may hold Directors of its own: they are here too (io.compOf), as they run
// in that instance, on its time. They are only read here, and stopped on: their cues are changed in the comp itself.
//   view.draw()            the graph changed

import { readCues, statesOf, inputsOf } from '../runtime/src/graph/director.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; };
const W = 300, BW = 84, BH = 28;

// What makes a cue go, in short: the words on its arrow.
export const cueWords = (c) => (c.kind === 'on' ? `on ${c.input}` : c.kind === 'when' ? `when ${c.input} ${c.op} ${c.value}` : c.kind === 'after' ? `after ${c.seconds}` : 'at end') + (c.if ? ` if ${c.if.input} ${c.if.op} ${c.if.value}` : '');
// Where the boxes stand: on a circle, the first at the top; two side by side; one in the middle.
export function placesOf(n, h) {
  if (n <= 1) return [[W / 2, h / 2]];
  if (n === 2) return [[W * 0.25, h / 2], [W * 0.75, h / 2]];
  const r = Math.min(W / 2 - BW / 2 - 6, h / 2 - BH / 2 - 10);
  return Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [W / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r]; });
}
// Where a line from the middle of a box towards a point leaves the box.
const edge = ([x, y], [tx, ty]) => { const dx = tx - x, dy = ty - y, k = Math.min(Math.abs((BW / 2 + 3) / (dx || 1e-6)), Math.abs((BH / 2 + 3) / (dy || 1e-6))); return [x + dx * k, y + dy * k]; };

export function createStates(root, io) {
  const box = el('div', { className: 'cstates' }), head = el('div', { className: 'shead' }), hint = el('p', { className: 'hint' });
  const pic = svg('svg', { class: 'schema', viewBox: `0 0 ${W} 240`, width: W, height: 240 });
  const followers = el('div', { className: 'sfollow' }); followers.hidden = true;
  box.append(head, pic, followers, hint);
  root.append(box);
  let on = false, chosen = null, heard = null, drag = null, followAt = null, followSig = '';

  // The Directors of this level and of the comps its Comp nodes show (key: its id, or "comp node/id"), and the one shown.
  const targets = () => {
    const l = io.level(), g = l?.g;
    if (!g) return [];
    const out = Object.keys(g.nodes).filter((id) => g.nodes[id].type === 'director').map((id) => ({ key: id, id, n: g.nodes[id], node: l.prefix + id, comp: null }));
    for (const [cid, c] of Object.entries(g.nodes)) {
      if (c.type !== 'comp') continue;
      const inner = io.compOf?.(cid);
      for (const [id, n] of Object.entries(inner?.graph?.nodes || {})) if (n.type === 'director') out.push({ key: cid + '/' + id, id, n, node: id, comp: l.prefix + cid, compName: inner.name, compNode: cid });
    }
    return out;
  };
  const directors = () => targets().map((t) => t.key);
  const shown = () => { const all = targets(); return all.find((t) => t.key === chosen) || all[0] || null; };
  const paramOf = (n, k) => n.params?.[k] ?? io.library().director.params[k].v;

  function draw() {
    if (!on) return;
    const t = shown(), id = t?.id, n = t?.n;
    pic.replaceChildren();
    if (!n) { head.replaceChildren(); followers.hidden = true; hint.textContent = 'A Director on this level shows here as boxes and arrows: its states and its cues.'; pic.style.display = 'none'; return; }
    pic.style.display = '';
    const states = statesOf(paramOf(n, 'states')), { cues } = readCues(paramOf(n, 'cues'), states);
    const h = states.length <= 2 ? 120 : states.length <= 4 ? 220 : 260;
    pic.setAttribute('viewBox', `0 0 ${W} ${h}`); pic.setAttribute('height', h);
    const at = placesOf(states.length, h), from = t.comp ? heard?.comps?.[t.comp] : heard, live = from?.nodes?.[t.node], frame = from?.frame ?? 0;
    head.replaceChildren(el('button', { type: 'button', className: 'sname', textContent: (n.title || 'Director') + (t.comp ? ` in ${t.compName}` : ''), title: t.comp ? `Inside the comp "${t.compName}", as it runs in the Comp node ${t.compNode}: select that node` : 'Select this node', onclick: () => io.select(t.compNode || id) }),
      ...(io.stopCue ? [el('button', { type: 'button', className: 'sstop' + (io.stopsOn(t.node, -1, t.comp) ? ' on' : ''), textContent: io.stopsOn(t.node, -1, t.comp) ? 'Stops at every cue' : 'Stop at a cue', title: 'The clock stops on exactly the step where a cue of this Director fires (Alt+click an arrow: only that cue). Click again to let it play on', onclick: () => { io.stopCue(t.node, -1, t.comp); draw(); } })] : []),
      ...(directors().length > 1 ? [el('button', { type: 'button', className: 'snext', textContent: '›', title: 'The next Director (on this level, then in its comps)', onclick: () => { const all = directors(); chosen = all[(all.indexOf(t.key) + 1) % all.length]; draw(); } })] : []));
    pic.append(svg('defs', {}, svg('marker', { id: 'sarrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, svg('path', { d: 'M0 0L10 5L0 10z', fill: 'currentColor' }))));
    // The arrows first, so the boxes lie over their ends. Two arrows between the same two boxes bend apart.
    const any = [W - 18, 14];
    cues.forEach((c, k) => {
      const from = c.from < 0 ? any : at[c.from], to = at[c.to];
      const a = c.from < 0 ? from : edge(from, to), b = edge(to, from), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const bend = c.from >= 0 && cues.some((x) => x.from === c.to && x.to === c.from) ? 16 : 0, cx = mx - ((b[1] - a[1]) / len) * bend, cy = my + ((b[0] - a[0]) / len) * bend;
      const fired = !!live && live.cue === k && frame - live.step >= 0 && frame - live.step < 30; // (for half a second after it fired)
      const stopping = io.stopsOn?.(t.node, k, t.comp);
      const g2 = svg('g', { class: 'cue' + (fired ? ' fire' : '') + (c.from < 0 ? ' any' : '') + (stopping ? ' stopat' : ''), 'data-k': k });
      g2.append(svg('title', {}, `${c.line}\nShift+click to take this cue away, Alt+click to stop the clock when it fires${stopping ? ' (it does now)' : ''}`), svg('path', { d: `M${a[0]} ${a[1]}Q${cx} ${cy} ${b[0]} ${b[1]}`, 'marker-end': 'url(#sarrow)' }));
      const tx = (mx + cx) / 2, ty = (my + cy) / 2, words = cueWords(c) + (c.cut ? ` · ${c.cut.transition}` : '');
      g2.append(svg('rect', { class: 'tag', x: tx - words.length * 2.7 - 4, y: ty - 7, width: words.length * 5.4 + 8, height: 14, rx: 3 }), svg('text', { x: tx, y: ty + 3.5 }, words));
      g2.onclick = (e) => { if (e.shiftKey && !t.comp) removeCue(id, n, k); else if (e.altKey && io.stopCue) { io.stopCue(t.node, k, t.comp); draw(); } };
      pic.append(g2);
    });
    if (cues.some((c) => c.from < 0)) pic.append(svg('g', { class: 'anyfrom' }, svg('circle', { cx: any[0], cy: any[1], r: 5 }), svg('text', { x: any[0] - 9, y: any[1] + 4, 'text-anchor': 'end' }, 'any')));
    states.forEach((name, i) => {
      const [x, y] = at[i], now = live ? live.state === i : i === Math.round(+paramOf(n, 'start') || 0);
      const g2 = svg('g', { class: 'state' + (now ? ' now' : ''), 'data-i': i });
      g2.append(svg('title', {}, `${name}: state ${i}${now ? ', the one it is in' : ''}\nDrag to another state to make a cue`), svg('rect', { x: x - BW / 2, y: y - BH / 2, width: BW, height: BH, rx: 6 }), svg('text', { x, y: y + 4 }, name));
      if (!t.comp) g2.onpointerdown = (e) => startDrag(e, id, n, i, at);
      pic.append(g2);
    });
    // Its followers: the nodes whose "state" it drives. A state of the Director spans them all (edit.js saveDirectorState).
    const fol = !t.comp && io.followers ? io.followers(id) : [];
    const sig = fol.length ? id + '|' + states.join(',') + '|' + fol.map((f) => f.id + f.title).join(',') : '';
    if (fol.length && sig === followSig) { /* (the same row: a choice that is open stays open) */ }
    else if (fol.length) {
      followSig = sig;
      const pick = el('select', { className: 'sfstate', title: 'A state of the Director' });
      states.forEach((nm, i) => pick.append(el('option', { value: String(i), textContent: nm })));
      pick.value = String(followAt ?? (live ? live.state : Math.round(+paramOf(n, 'start') || 0)));
      pick.onchange = () => { followAt = +pick.value; };
      const say = (b, text) => { const was = b.textContent; b.textContent = text; setTimeout(() => { if (b.isConnected) b.textContent = was; }, 1400); };
      const go = el('button', { type: 'button', className: 'sfgo', textContent: 'Go there', title: 'Put every follower on this state, to change it (what moves them sleeps meanwhile)', onclick: () => { followAt = +pick.value; const k = io.goFollowers(id, followAt); say(go, k ? `${k} there` : 'None has it'); } });
      const keep = el('button', { type: 'button', className: 'sfsave', textContent: 'Save state', title: 'Keep every follower as it stands now as this state of the Director: one that has no state of this name gets one', onclick: () => { followAt = +pick.value; const k = io.saveFollowers(id, followAt); say(keep, k ? `Kept on ${k}` : 'Nothing to keep'); } });
      followers.replaceChildren(el('span', { className: 'sflabel', textContent: 'Moves ' + fol.map((f) => f.title).join(', '), title: 'The nodes whose "state" this Director drives: each goes to its state of the same name' }), pick, go, keep);
      followers.hidden = false;
    } else { followers.hidden = true; followSig = ''; }
    hint.textContent = t.comp ? `As it runs in ${t.compNode}. Its cues are changed in the comp "${t.compName}" itself; Alt+click an arrow to stop the clock when it fires.` : live ? '' : 'Play to see the state it is in. Drag from one state to another to make a cue; shift+click an arrow to take it away.';
  }

  // ------------------------------------------------------------ editing: the lines of text are written, nothing else
  const inputsWired = (id) => { const g = io.level().g; return 'abcdefgh'.split('').filter((k) => g.wires.some((w) => w.to[0] === id && w.to[1] === k)); };
  function addCue(id, n, from, to) {
    const states = statesOf(paramOf(n, 'states')), text = String(paramOf(n, 'cues') ?? '').replace(/\s+$/, '');
    const { cues } = readCues(text, states), used = inputsOf(cues), wired = inputsWired(id);
    // what makes it go: an input that is wired and that no cue from this state uses yet, else a few seconds
    const free = wired.find((k) => !cues.some((c) => c.from === from && c.input === k)) || wired[0];
    const line = `${states[from]} > ${states[to]} ${free ? `on ${free}` : 'after 1'}`;
    io.setCues(id, (text ? text + '\n' : '') + line, `A cue: ${line}${free ? '' : ' (wire a click into a, and write "on a")'}`);
    return used;
  }
  function removeCue(id, n, k) {
    const states = statesOf(paramOf(n, 'states')), text = String(paramOf(n, 'cues') ?? ''), { cues } = readCues(text, states), line = cues[k]?.line;
    if (!line) return;
    const lines = text.split('\n'), i = lines.findIndex((l) => l.replace(/#.*$/, '').trim() === line);
    if (i < 0) return;
    lines.splice(i, 1);
    io.setCues(id, lines.join('\n'), `Took away: ${line}`);
  }
  function startDrag(e, id, n, from, at) {
    e.preventDefault(); e.stopPropagation();
    const r = pic.getBoundingClientRect(), vb = pic.viewBox.baseVal, local = (ev) => [(ev.clientX - r.left) * vb.width / r.width, (ev.clientY - r.top) * vb.height / r.height];
    const line = svg('line', { class: 'pull', x1: at[from][0], y1: at[from][1], x2: at[from][0], y2: at[from][1], 'marker-end': 'url(#sarrow)' });
    pic.append(line);
    drag = { from };
    const move = (ev) => { const [x, y] = local(ev); line.setAttribute('x2', x); line.setAttribute('y2', y); };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); line.remove(); drag = null;
      const [x, y] = local(ev), to = at.findIndex(([bx, by]) => Math.abs(x - bx) < BW / 2 && Math.abs(y - by) < BH / 2);
      if (to >= 0 && to !== from) addCue(id, n, from, to); else if (to === from) io.select(id);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }

  return {
    show(v) { on = v; box.hidden = !v; draw(); },
    follow(id) {
      const g = io.level()?.g, type = id && g?.nodes[id]?.type;
      if (type === 'director' && id !== chosen) { chosen = id; draw(); }
      // (a Comp node: the first Director of its comp, unless one of it is shown already)
      if (type === 'comp' && !chosen?.startsWith(id + '/')) { const t = targets().find((x) => x.compNode === id); if (t) { chosen = t.key; draw(); } }
    },
    has: () => directors().length > 0,
    heard(m) {
      heard = m;
      if (!on || drag) return;
      draw();
    },
    draw,
  };
}
