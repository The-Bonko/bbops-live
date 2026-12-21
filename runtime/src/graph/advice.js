// bbops live — advice: what builds, but is most likely not what you meant.
//
//   advise(graph, library)     [{ path, id, message, flat }], as validate() of edit.js gives them, with the id in the
//                              flat graph as well; [] when it has nothing to say
//
// validate() names mistakes: a graph with one of those does not build, or not as it is written. What stands here
// builds without a word, and then the picture is black, a slider does nothing or a movement goes the wrong way. So it
// is a warning, never a stop: whoever does it on purpose goes on. The studio shows it on the node, in orange, and an
// agent gets it with the mistakes (tools/agent.mjs), in the same words.
//
// Reads the graph and leaves it as it is. No page, no GPU.

import { sinkOf, paramOf } from './types.js';
import { defOf, levelAt } from './subnet.js';
import { limitsOf } from './tracks.js';
import { SAYS, holesOf } from './holes.js';

// The inputs without which a node gives nothing. Where nothing wired in has a meaning of its own (a camera, a light, a
// mask, the clock) it is not in the list.
export const NEEDS = {
  ...Object.fromEntries(('curvestyle curvetransform curveduplicate curvetrim curveresample curvedeform rasterize curvestopoints').split(' ').map((t) => [t, ['curves']])),
  ...Object.fromEntries(('pointstocurves effector pointstyle pointnormal pointattribute pointnoise pointsmooth pointsend pointforce pointflow pointcollide pointtarget pointkill pointfield rendertype renderpoints fluidsurface renderlines pointcode pointsort stagger pointarrange letterswap pointstovolume pointbuttons').split(' ').map((t) => [t, ['points']])),
  ...Object.fromEntries(('contrast hsv light transform warp blur monosdf edge sharpen dilate mirror crop polar slope tonemap livedepth depthoffield lightspread glow trail handtracker facetracker').split(' ').map((t) => [t, ['source']])),
  ...Object.fromEntries(['band', 'onset', 'beat', 'sections', 'spectrum'].map((t) => [t, ['audio']])),
  ...Object.fromEntries(['volumeslice', 'volumesurface', 'volumedetail', 'volumerender'].map((t) => [t, ['volume']])),
  pointsbegin: ['source'], pointblend: ['points', 'target'], followcurve: ['points', 'curves'], gridroute: ['starts', 'targets'], letterwalk: ['points', 'target'], curvemorph: ['a', 'b'], volumecombine: ['a'],
  edgepoints: ['source'], extrude: ['distance'], distance: ['seed'], surfacesmooth: ['depth'], depthtonormal: ['depth'], depthtopoints: ['depth'], fluid3d: ['source'], smoke3d: ['source'], button: ['area'],
};

// What always runs from 0 to 1. Not here: what a slider of the node decides (an LFO, a Counter).
export const UNIT = {
  pointer: ['x', 'y', 'down', 'inside'], key: ['held'], scroll: ['page'], button: ['hover', 'down', 'on'], toggle: ['out'], handtracker: ['down', 'open', 'seen'], facetracker: ['mouth', 'smile', 'blink', 'brows', 'seen'],
  audioin: ['level'], band: ['out'], beat: ['phase', 'beat', 'bar', 'hit'], onset: ['hit'], sections: ['progress', 'energy'], audiohub: ['level', 'bass', 'mid', 'high', 'hit', 'phase'],
};
// Of these inputs one is enough, and without any the node does nothing.
export const SOME = { effector: ['move', 'lift', 'size', 'colour'] };
const PASSES = { follow: 'source', null: 'source' }; // gives on what comes in
const WIDE = 10; // a slider this long is not moved by 0 to 1 in a way you can see
const FAR = 20;  // a number may be set past the ends of its slider, and that is often meant; so many times the slider is not

// How many letters two words differ: one too many, too few, another one, or two that changed places.
function apart(a, b) {
  let before = null, row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (before && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row; row = next;
  }
  return row[b.length];
}
// The names most like the one that was asked for: a slip of the pen, or a name that holds the other. [] when none is.
export function nearest(name, names) {
  const w = String(name).toLowerCase(), far = (n) => { const x = n.toLowerCase(); return x === w ? 0 : w.length > 2 && x.length > 2 && (x.includes(w) || w.includes(x)) ? 1 : apart(w, x); };
  return names.map((n) => [far(n), n]).filter(([d, n]) => d <= Math.max(1, Math.floor(Math.min(w.length, n.length) / 3))).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, n]) => n);
}
// The end of a sentence about a name that is not there: what it could have been.
export function meant(name, names) {
  const near = nearest(name, names);
  return near.length ? `. Did you mean ${near.map((n) => `"${n}"`).join(' or ')}?` : names.length ? ` (it has ${names.slice(0, 24).join(', ')}${names.length > 24 ? ' and more' : ''})` : '';
}

const round = (v) => +(+v).toFixed(3);

export function advise(root, library) {
  const found = [];
  if (!Object.values(library).some((d) => d.outs)) return found; // the library of an older runtime
  (function level(path) {
    const at = path.length ? levelAt(root, path, library) : null, g = path.length ? at?.g : root, nodes = g?.nodes || {}, wires = g?.wires || [];
    const say = (id, message) => found.push({ path, id, flat: (at?.prefix || '') + id, message });
    const into = (id, name) => wires.find((w) => w.to[0] === id && w.to[1] === name && nodes[w.from[0]]);
    const goesOn = new Set(wires.map((w) => w.from[0]));
    if (!path.length) {
      // An Output with nothing in it, while there is something to show and nothing else is looked at.
      const out = sinkOf(root, library), some = Object.values(nodes).some((n) => { const d = defOf(n, library); return d && !d.sink && d.out.length; });
      if (out && some && !into(out, 'source') && (!root.view || root.view === out)) say(out, 'nothing goes into the Output, so there is no picture');
    }
    // Does this output always run from 0 to 1? Also behind a node that only passes it on.
    const unit = ([id, port], seen = new Set()) => {
      const n = nodes[id];
      if (!n || seen.has(id)) return null;
      seen.add(id);
      if (Object.hasOwn(UNIT, n.type) && UNIT[n.type].includes(port)) return `${defOf(n, library).title} "${port}"`;
      const w = Object.hasOwn(PASSES, n.type) && into(id, PASSES[n.type]);
      return w && !w.range ? unit(w.from, seen) : null;
    };
    for (const [id, n] of Object.entries(nodes)) {
      const d = defOf(n, library);
      if (!d) continue;
      const names = Object.keys(d.params).filter((k) => !d.params[k].hidden);
      for (const [k, v] of Object.entries(n.params || {})) {
        const p = d.params[k];
        if (!p) { say(id, `${d.title} has no slider "${k}", so it does nothing${meant(k, names)}`); continue; }
        if (typeof p.v !== 'number' || p.choice || p.hidden || !Number.isFinite(+v)) continue;
        const { min, max } = limitsOf(p, (q) => n.params?.[q] ?? d.params[q]?.v);
        if (Math.max(min - v, v - max) > FAR * (max - min)) say(id, `${d.title}: "${k}" is ${round(v)}, and the slider runs from ${min} to ${max}`);
      }
      // Only of a node that is in use: one that was just put down is not wrong yet.
      if (goesOn.has(id) && !n.bypass) for (const name of Object.hasOwn(NEEDS, n.type) ? NEEDS[n.type] : []) {
        const i = d.in.find((x) => x.name === name);
        if (i && !into(id, name)) say(id, `${d.title}: nothing is wired into "${name}", so it gives nothing${i.help ? ` (${i.help})` : ''}`);
      }
      if (goesOn.has(id) && !n.bypass && Object.hasOwn(SOME, n.type) && !SOME[n.type].some((k) => into(id, k))) say(id, `${d.title}: nothing is wired into ${SOME[n.type].map((k) => `"${k}"`).join(', ')}, so it changes nothing`);
    }
    // A number for a Text that has no place for it.
    for (const w of wires) {
      const n = nodes[w.to[0]], name = w.to[1];
      if (n?.type === 'text' && SAYS.includes(name) && !holesOf(n.params?.text).includes(name)) say(w.to[0], `Text: a number goes into "${name}", but the text does not say it. Write {${name}} where it has to stand`);
    }
    for (const w of wires) {
      const d = defOf(nodes[w.to[0]], library), k = d && paramOf(d, w.to[1]), p = k && d.params[k];
      if (!p || w.range || w.add) continue;
      const from = unit(w.from), [lo, hi] = p.soft || [p.min, p.max];
      if (from && hi - lo > WIDE) say(w.to[0], `${d.title}: ${from} gives 0 to 1, and the slider "${k}" runs from ${lo} to ${hi}. Give the wire a range, such as [${lo}, ${hi}]`);
    }
    for (const [id, n] of Object.entries(nodes)) if (n.type === 'subnet') level([...path, id]);
  })([]);
  return found;
}
