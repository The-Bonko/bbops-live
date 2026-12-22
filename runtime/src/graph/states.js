// bbops live — states: a node kept in a few positions, and one slider that glides between them.
//
//   n5: { type: 'shape', params: { width: 40, x: 50, state: 1 },
//         states: [{ name: 'Rest', params: { width: 20 } }, { name: 'Pressed', params: { width: 40 } }] }
//
// A state only holds the sliders that differ: every state of a node holds the same ones. All others stay the
// sliders of the node and count for every state. params.state is where it is along the list: 0 is the first
// state, 1 the second, 0.5 halfway. It is a slider like any other (defOf in subnet.js adds it to the node), so it
// takes keys, a Drive and a wire. Past the two ends, where the spring of a Follow goes, it goes on for half a state.
//
//   was: { x: 50 }   what a slider was when you came to this state, for every slider that changed since then.
//                    Saving a new state gives the state you were on these numbers back (saveState in edit.js).
//
// withStates() turns this into small hidden nodes right before the graph is folded flat, as a Drive is: a Value
// with everything that moves "state", and for every slider that differs a State number (statelerp in nodes.js)
// with a wire to that slider. Changing a number of a state, or "state" itself, builds no kernel.
//
// What stands where in the row: the number of the states takes the place of the slider. Keys on that slider, a
// Drive or a wire that does not add go before it; a Drive or a wire that adds is added to it.
//
// stateby: 'name' on a node that changes points: every point reads its own place along the states from a number it
// carries (statename), such as the "t" of a Stagger. Then the hidden nodes are wired to "each_" ports, and the kernel
// of the node asks them per point (eachOf in compile.js). When the points also carry which move they are in (stepOf in
// stagger.js) they go on from the last state to the first. Muting "state" lets all points stand at the slider again.
//
// A Blend Space wired into "state" (blendspace.js) mixes the states with its weights instead: every slider that
// differs gets a stateblend in place of a statelerp, with the weight of the point of each state wired into it (the
// point with the name of the state, else the one with its number). Then there is no number "state" at all.
//
// The numbers of a Text belong to the page and not to a kernel: those are mixed in plain code (mixAt, index.js),
// so "state" of a Text takes keys but no wire, as its other sliders.

import { PORT, portable } from './types.js';
import { driveId, driveOf, isMuted, setDrive, setMute, sumNode, SUM } from './modulate.js';
import { afterOf, keyable, setAfter, setTrack, trackOf } from './tracks.js';
import { matchStates, pointsOf } from './blendspace.js';

export const STATE = 'state';
export const STATE_BY = 'stateby', STATE_NAME = 'statename';
export const EACH = 'each_'; // the port for a number per point
export const MOST_STATES = 8;
const PAST = 0.5; // how far past the first and the last state it goes on

export const hasStates = (g) => Object.values(g?.nodes || {}).some((n) => n.states);
// Does "state" do anything? One state alone is only a position that was kept.
export const glides = (n) => n?.states?.length > 1;
// The sliders that differ between the states of a node.
export const differing = (n) => Object.keys(n?.states?.[0]?.params || {});
export const differs = (n, k) => !!n?.states?.[0] && k in n.states[0].params;
// Can this parameter of a node be in its states? Every number a wire can drive, every colour, and the numbers of a Text.
export const stateable = (p, k) => !!p && k !== STATE && !p.choice && !p.ref && !p.when && keyable(p) && (portable(p) || Array.isArray(p.v) || !!p.dom);
// The parameters of a node that can, by its definition (see defOf). None when it has a parameter "state" of its own.
export const canState = (d) => (!d || d.sink || (d.params[STATE] && !d.params[STATE].states) ? [] : Object.keys(d.params).filter((k) => stateable(d.params[k], k)));
// The slider "state", as a parameter of the node.
export const stateParam = (n, d) => ({ v: 0, min: 0, max: n.states.length - 1, states: true, ...(Object.values(d.params).some((p) => p.dom) ? { dom: true, says: 'space' } : {}), // (a Text takes a Blend Space, and nothing else)
  help: 'where it is along its states: ' + n.states.map((s, i) => `${i} is ${s.name}`).join(', ') + '; in between it glides from one to the next' });

// Can every point have its own place along the states? A node that only changes the points that come in.
export const perPointState = (d) => d?.in?.[0]?.type === 'points' && Object.values(d.outs || {}).some((o) => o.type === 'points') && !d.state && !d.hold && !d.begin && !d.end;
export const stateByParams = (n) => ({
  [STATE_BY]: { v: 'slider', choice: ['slider', 'name'], help: 'what says where along the states it is: the slider "state" for all points, or a number of each point, so they go one after another. Click a state above to stand still there and change it' },
  [STATE_NAME]: { show: { [STATE_BY]: ['name'] }, v: 't', code: true, line: true, help: 'for "stateby: name": the name of the number, as a Stagger writes it: 0 is the first state, 1 the second. With "then: go on" on that Stagger the points go along all states, and from the last to the first again' },
});
// Do the points say where this node is along its states now? (Not while "state" is muted.)
export const byPoint = (n) => glides(n) && n.params?.[STATE_BY] === 'name' && !isMuted(n, STATE);

// The state a change goes into: the nearest one.
export const nearest = (n, at = +n.params?.[STATE] || 0) => Math.min(n.states.length - 1, Math.max(0, Math.round(at)));

// A number (or a colour) along the list. The kernel of statelerp in nodes.js is the same sum: change one and change the other.
export function mixAt(list, at, { min = -Infinity, max = Infinity } = {}) {
  const n = list.length, s = Math.min(n - 1 + PAST, Math.max(-PAST, at));
  if (Array.isArray(list[0])) return list[0].map((_, c) => mixAt(list.map((v) => v[c]), at, { min: 0, max: 1 }));
  const i = Math.min(n - 2, Math.max(0, Math.floor(s))), t = s - i;
  if (n < 2 || t === 0) return list[n < 2 ? 0 : i];
  return t === 1 ? list[i + 1] : Math.min(max, Math.max(min, list[i] + (list[i + 1] - list[i]) * t));
}
const rgb = (v) => { if (typeof v !== 'string') return v; const n = parseInt(v.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const listOf = (n, k) => n.states.map((s) => rgb(s.params[k]));

// Do the states move this slider, or does something go before them? (wires: those of its level)
const held = (n, k) => !(trackOf(n, k) && !isMuted(n, k)) && !(driveOf(n, k) && !driveOf(n, k).add && !isMuted(n, k));

// ------------------------------------------------------------------ the names
// What the hidden nodes are called, from the name of the node itself.
const valueId = (id) => id + 'S', lerpId = (id, k) => id + 'S' + k, sumId = (id, k) => lerpId(id, k) + '_sum';
export const watchName = valueId; // the number of "state" comes back by this name when a wire or a Drive moves it
// How a slider of a node with states is called while it runs, or null when nothing is different about it:
// key its number, track its keys, drive its Drive; state the state a change goes into. flat: the name of the node.
export function stateTarget(n, k, flat, dom, at) {
  if (!glides(n)) return null;
  if (k === STATE) return dom ? null : { key: valueId(flat) + '_value', track: valueId(flat) + '_value', drive: driveId(valueId(flat), 'value') };
  if (!differs(n, k) || !held(n, k)) return null;
  const state = nearest(n, at);
  return { key: dom ? `${flat}_${k}_v${state}` : `${lerpId(flat, k)}_v${state}`, state, ...(dom ? {} : { drive: driveId(sumId(flat, k), 'value') }) };
}

// ------------------------------------------------------------------ unfolding
// One level with the hidden nodes in it. The graph it is given is left as it is.
export function withStates(g, library) {
  if (!hasStates(g)) return g;
  const nodes = { ...g.nodes };
  let wires = [...(g.wires || [])];
  for (const [id, n] of Object.entries(g.nodes)) {
    if (!n.states) continue;
    const params = library[n.type]?.params || {};
    if (Object.values(params).some((p) => p.dom)) continue; // a Text: see compile.js
    const { states, was, ...bare } = n, port = PORT + STATE;
    const own = nodes[id] = { ...bare }, each = byPoint(n) && perPointState(library[n.type]);
    if (!each && own.params?.[STATE_BY]) { own.params = { ...own.params }; delete own.params[STATE_BY]; }
    for (const q of ['keys', 'after', 'drives', 'mute']) if (own[q]) own[q] = { ...own[q] };
    const into = (k) => wires.find((w) => w.to[0] === id && w.to[1] === PORT + k);
    const list = glides(n) ? differing(n).filter((k) => held(n, k) && (!into(k) || into(k).add)) : [];
    // "state": its number, and everything that moves it. Muted it stands still, a wire as well.
    const wire = into(STATE), slept = isMuted(n, STATE), S = valueId(id);
    wires = wires.filter((w) => w !== wire);
    const space = !each && !slept && wire && g.nodes[wire.from[0]]?.type === 'blendspace' && wire.from[1] === STATE ? g.nodes[wire.from[0]] : null;
    const weightOf = space ? matchStates(states.map((x) => x.name), pointsOf(space.params?.points ?? library.blendspace?.params?.points?.v).map((x) => x.name)) : null;
    if (list.length && !each && !space) {
      const value = nodes[S] = { type: 'value', params: { value: +(n.params?.[STATE] ?? 0) }, limits: { value: { min: 0, max: states.length - 1 } } };
      if (trackOf(n, STATE)) { setTrack(value, 'value', trackOf(n, STATE)); setAfter(value, 'value', afterOf(n, STATE)); }
      if (driveOf(n, STATE)) setDrive(value, 'value', driveOf(n, STATE));
      if (slept) setMute(value, 'value', true);
      if (wire && !slept) wires.push({ ...wire, to: [S, PORT + 'value'] });
      if (!slept && (wire || driveOf(n, STATE))) value.watch = true; // only the kernels know it: the studio asks for it
    }
    for (const q of ['keys', 'after', 'drives', 'mute']) if (own[q]) { delete own[q][STATE]; if (!Object.keys(own[q]).length) delete own[q]; }
    for (const k of list) {
      const at = lerpId(id, k), all = listOf(n, k), colour = Array.isArray(all[0]), add = into(k), drive = !isMuted(n, k) && driveOf(n, k);
      const p = params[k] || {}, knob = !library[n.type]?.params?.[k] && Object.values(n.graph?.nodes || {}).find((x) => x.type === 'subin')?.knobs?.find((x) => x.name === k);
      const { min = -1e6, max = 1e6 } = knob || p;
      const values = Object.fromEntries(all.map((v, i) => ['v' + i, colour ? v : +v]));
      if (space) {
        nodes[at] = { type: colour ? 'stateblendcolour' : 'stateblend', params: { n: String(states.length), ...values } };
        weightOf.forEach((j, i) => { if (j >= 0) wires.push({ from: [wire.from[0], 'w' + j], to: [at, 'w' + i] }); });
      } else {
        nodes[at] = { type: colour ? 'statecolour' : 'statelerp', params: { n: String(states.length), ...(colour ? {} : { low: min, high: max }), ...values } };
        wires.push(each ? { from: [at, 'out'], to: [id, EACH + k] } : { from: [S, 'out'], to: [at, PORT + 'at'] });
      }
      let from = each ? null : at;
      if (add || drive) { // what adds to the slider adds to the number of the states
        from = sumId(id, k);
        nodes[from] = sumNode();
        if (!each) wires.push({ from: [at, 'out'], to: [from, 'a'] });
        if (drive) { setDrive(nodes[from], 'value', drive); setDrive(own, k, null); }
        if (add) { const { add: _, ...rest } = add; wires = wires.filter((w) => w !== add); wires.push({ ...rest, to: [from, SUM], ...(drive ? { add: true } : {}) }); }
      }
      if (from) wires.push({ from: [from, 'out'], to: [id, PORT + k] });
    }
  }
  return { ...g, nodes, wires };
}
