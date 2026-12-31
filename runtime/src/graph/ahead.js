// bbops live — what a number is going to be.
//
// What runs on the clock can be worked out for any moment, without the kernels: a Keys, an Oscillator, a Wander, a
// Modulate on Time, and the sums between them. The studio draws it ahead, as the small curve on the node itself.
//
//   aheadOf(g, id, { library, duration, bpm, out }) -> (frame) => number, or null when nobody can know it ahead
//   aheadOf(g, id, { …, param })                       the same for one slider of the node: its keys, its Drive and the
//                                                       wire into it (the channels of Motion)
//
// out: which output, for a node with more than one number (a Conductor). bpm: the tempo of the levels above this one.
// g is one level of the graph, with its wires and Drives as they are written down. What comes from the pointer, the
// sound, a node with memory or the level above is not known: then the studio draws what the page says it was.

import { VALUES } from '../curves/values.js';
import { conductorIn, TEMPO, tempoOf } from './conductor.js';
import { driveAt, driveOf, inSeconds, isMuted, paramOfDrive, shapeOf } from './modulate.js';
import { stepsOf } from './delay.js';
import { FPS, limitsOf, liveTrack, trackAt, trackOf, valueAt } from './tracks.js';
import { PORT } from './types.js';

const KNOWN = new Set(['time', 'lfo', 'wander', 'keys', 'envelope', 'value', 'null', 'math', 'remap', 'quantize', 'clamp', 'modulate', 'conductor']);

// audio(id, out): for a Band or the "level" of an Audio In, frame -> number from the table of its file, or null while
// the studio has no table of it (the page sends it, see core/audio.js).
const SOUND = new Set(['band', 'audioin', 'onset', 'beat', 'sections', 'notes']);
export function aheadOf(g, id, { library, duration, bpm = TEMPO, out, audio = null, param = null }) {
  const leads = conductorIn(g), tempo = (n) => (n.type === 'conductor' ? tempoOf(n) : leads ? tempoOf(g.nodes[leads]) : bpm);
  const wires = (g.wires || []).filter((w) => !w.mute), into = (at, name) => wires.find((w) => w.to[0] === at && w.to[1] === name && g.nodes[w.from[0]]);
  const track = (n, k) => (isMuted(n, k) ? null : trackOf(n, k)), drive = (n, k) => (isMuted(n, k) ? null : inSeconds(driveOf(n, k), tempo(n)));
  // What a slider is made of here: a channel of a Conductor is one too.
  const about = (n, k) => library[n.type].params[k] || n.channels?.find((c) => c.name === k);
  // Can it all be known? done: the nodes that were looked at.
  const done = new Set();
  const knows = (at, path, port) => {
    const n = g.nodes[at];
    if (n?.type === 'conductor') { // only this channel of it
      const k = port ?? n.channels?.[0]?.name, way = at + '.' + k, d = drive(n, k), w = into(at, PORT + k), kept = !w || w.add;
      if (!about(n, k) || n.bypass || n.states || path.includes(way) || kept && (d && paramOfDrive(d, 'source') !== 'time' || (!d || d.add) && track(n, k) && into(at, 'time'))) return false;
      return !w || knows(w.from[0], [...path, way], w.from[1]);
    }
    if (n && SOUND.has(n.type)) return !!audio && !n.bypass && !!audio(at, port ?? library[n.type].out.find((o) => library[n.type].outs[o].type === 'value'));
    if (n?.type === 'time' && (port === 'day' || port === 'left')) return false; // (the clock on the wall is another one at every look)
    if (!n || !KNOWN.has(n.type) || path.includes(at) || n.states) return false;
    if (done.has(at)) return true;
    if (n.type === 'modulate' && paramOfDrive(n.params, 'source') !== 'time' && !n.bypass) return false;
    if (n.type === 'envelope' && !into(at, 'age')) return false; // it waits for something
    const first = library[n.type].in?.[0]?.name;
    for (const w of wires) if (w.to[0] === at && g.nodes[w.from[0]] && (!n.bypass || w.to[1] === first) && !knows(w.from[0], [...path, at], w.from[1])) return false;
    if (!n.bypass) for (const [k, d] of Object.entries(n.drives || {})) if (!isMuted(n, k) && paramOfDrive(d, 'source') !== 'time') return false;
    done.add(at);
    return true;
  };
  if (param !== null) { // one slider: what moves it has to be known, and nothing else of the node
    const n = g.nodes[id], d = n && !n.bypass && drive(n, param), w = n && into(id, PORT + param);
    if (!n || !about(n, param) || d && paramOfDrive(d, 'source') !== 'time' || w && !knows(w.from[0], [id], w.from[1])) return null;
  } else if (!knows(id, [], out)) return null;

  const bounds = (n, k) => limitsOf(about(n, k), (q) => n.params?.[q] ?? library[n.type].params[q].v);
  // A slider at a moment: its number or its keys, its Drive, and the wire into it.
  const number = (at, k, f, own) => {
    const n = g.nodes[at], d = drive(n, k), w = into(at, PORT + k);
    let v = null;
    const base = () => own?.() ?? (track(n, k) ? valueAt(liveTrack(n, k), f, bounds(n, k)) : +(n.params?.[k] ?? about(n, k).v));
    if (!w || w.add) v = d ? driveAt(d, f, duration) + (d.add ? base() : 0) : base();
    if (!w) return v;
    const x = value(w.from[0], f - stepsOf(w.delay), w.from[1])[0], to = w.range ? +w.range[0] + (w.range[1] - w.range[0]) * x : x;
    return w.add ? v + to : to;
  };
  function value(at, f, port) {
    const n = g.nodes[at], def = library[n.type];
    const input = (name) => { const w = into(at, name); return w ? value(w.from[0], f - stepsOf(w.delay), w.from[1]) : null; }; // (a wire with a delay, as the kernels have it)
    if (n.type === 'conductor') { const v = number(at, port ?? n.channels[0].name, f); return [v, v, v, v]; }
    if (SOUND.has(n.type)) { const v = audio(at, port ?? def.out.find((o) => def.outs[o].type === 'value'))(f) ?? 0; return [v, v, v, v]; }
    if (n.bypass) return input(def.in?.[0]?.name) || [0, 0, 0, 0];
    if (n.type === 'modulate') {
      const d = { ...n.params };
      for (const [k, p] of Object.entries(def.params)) if (!p.choice && !p.code && !p.text) d[k] = number(at, k, f);
      const v = driveAt(inSeconds(d, tempo(n)), f, duration) ?? 0;
      return [v, v, v, v];
    }
    return VALUES[n.type]({
      id: at, env: { time: f / FPS }, value: input, num: (k) => number(at, k, f),
      numAt: (k, seconds) => number(at, k, f, () => (track(n, k) ? trackAt(liveTrack(n, k), seconds, bounds(n, k)) : null)),
      choice: (k) => (track(n, k) ? valueAt(liveTrack(n, k), f) : n.params?.[k] ?? def.params[k].v),
    }, def.out[0]);
  }
  return (f) => { try { const v = param !== null ? number(id, param, f) : value(id, f, out)[0]; return Number.isFinite(v) ? v : null; } catch { return null; } };
}

// One round of a shape from 0 to 1, as a small example: { at: (s) => 0 to 1, seconds }, or null for a shape that
// only has a form once something happens.
const soft = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export function exampleOf(d) {
  const shape = shapeOf(d), a = Math.max(+paramOfDrive(d, 'attack'), 0.0001), r = Math.max(+paramOfDrive(d, 'release'), 0.0001), every = Math.max(0.05, +paramOfDrive(d, 'every'));
  if (paramOfDrive(d, 'source') === 'time') return null;
  const one = (s) => (s < 0 ? 0 : soft(s / a) * (1 - soft((s - a) / r)));
  if (shape === 'push') return { at: one, seconds: a + r };
  if (shape === 'repeat') return { at: (s) => one(s - Math.min(2, Math.floor(s / every)) * every), seconds: 2 * every + a + r };
  return null;
}
