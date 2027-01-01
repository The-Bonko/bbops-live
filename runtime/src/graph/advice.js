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
import { timesOf } from './layout.js';
import { ASKS } from './volumenear.js';
import { directorInto } from './states.js';

// The inputs without which a node gives nothing. Where nothing wired in has a meaning of its own (a camera, a light, a
// mask, the clock) it is not in the list.
export const NEEDS = {
  ...Object.fromEntries(('curvestyle curvetransform curveduplicate curvetrim curveresample curvedeform rasterize curvestopoints').split(' ').map((t) => [t, ['curves']])),
  ...Object.fromEntries(('pointstocurves pointcells effector pointstyle pointnormal pointattribute pointnoise pointsmooth pointsend pointforce pointneighbours pointflow pointcollide pointtarget pointrelease piecepoints pointkill pointfield rendertype renderpoints fluidsurface renderlines pointcode pointsort stagger pointarrange letterswap pointstovolume pointbuttons strands holdtogether pointgrab pointrelax circlepack rendersheet pointtrail hair hangingletters').split(' ').map((t) => [t, ['points']])),
  ...Object.fromEntries(('contrast hsv light transform warp blur monosdf edge sharpedge sharpen inkdrop inkcomb colorregions dilate mirror crop polar slope tonemap livedepth depthoffield lightspread glow trail handtracker facetracker pointtracker blobtracker opticalflow cornerpin vectorblur').split(' ').map((t) => [t, ['source']])),
  ...Object.fromEntries(['band', 'onset', 'beat', 'sections', 'notes', 'spectrum'].map((t) => [t, ['audio']])),
  ...Object.fromEntries(['volumeslice', 'volumesurface', 'volumedetail', 'volumerender'].map((t) => [t, ['volume']])),
  pointsbegin: ['source'], pointblend: ['points', 'target'], followcurve: ['points', 'curves'], textoncurve: ['points', 'curves'], gridroute: ['starts', 'targets'], letterwalk: ['points', 'target'], curvemorph: ['a', 'b'], volumedisplace: ['volume'], volumeblur: ['volume'], volumemeasure: ['volume'], volumeadvect: ['volume'], volumelookup: ['volume'], volumedistance: ['volume'], volumetrail: ['shape'], grow: ['volume'], volumedeform: ['volume'], volumedamage: ['volume'], volumecombine: ['a'],
  wetpaint: ['paint'], growth: ['source'], edgepoints: ['source'], extrude: ['distance'], shapesheet: ['distance'], balloon: ['shape'], distance: ['seed'], surfacesmooth: ['depth'], depthtonormal: ['depth'], heighttonormal: ['height'], surfacemasks: ['surface'], depthtopoints: ['depth'], fluid3d: ['source'], smoke3d: ['source'], button: ['area'],
};

// What always runs from 0 to 1. Not here: what a slider of the node decides (an LFO, a Counter).
export const UNIT = {
  pointer: ['x', 'y', 'down', 'inside'], key: ['held'], scroll: ['page'], button: ['hover', 'down', 'on'], toggle: ['out'], handtracker: ['down', 'open', 'seen'], facetracker: ['mouth', 'smile', 'blink', 'brows', 'seen'], pointtracker: ['seen'], blobtracker: ['seen'],
  audioin: ['level'], band: ['out'], beat: ['phase', 'beat', 'bar', 'hit'], onset: ['hit'], sections: ['progress', 'energy'], notes: ['c', 'cs', 'd', 'ds', 'e', 'f', 'fs', 'g', 'gs', 'a', 'as', 'b', 'minor'], audiohub: ['level', 'bass', 'mid', 'high', 'hit', 'phase'],
};
// Of these inputs one is enough, and without any the node does nothing.
export const SOME = { effector: ['move', 'lift', 'size', 'colour'] };
const PASSES = { follow: 'source', null: 'source' }; // gives on what comes in
const WIDE = 10; // a slider this long is not moved by 0 to 1 in a way you can see
const LONG = 3; // so many volume nodes before a node that looks around is a chain worth a word
const FAR = 20;  // a number may be set past the ends of its slider, and that is often meant; so many times the slider is not
const WIDE_BLUR = 60; // px of a Blur from which "half" gives nearly the same picture (see the Blur below)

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

const layoutsIn = (g, library) => Object.values(g?.nodes || {}).flatMap((n) => (n?.graph ? layoutsIn(n.graph, library) : n?.type === 'layout' && !n.bypass ? [{ rows: n.params?.rows ?? library.layout.params.rows.v, tall: n.params?.tall ?? '', tablet: n.params?.tablet ?? '' }] : []));

export function advise(root, library) {
  const found = [], layouts = layoutsIn(root, library);
  if (!Object.values(library).some((d) => d.outs)) return found; // the library of an older runtime
  (function level(path) {
    const at = path.length ? levelAt(root, path, library) : null, g = path.length ? at?.g : root, nodes = g?.nodes || {}, wires = g?.wires || [];
    const say = (id, message, fix = null) => found.push({ path, id, flat: (at?.prefix || '') + id, message, ...(fix ? { fix } : null) });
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
        // (what stands beside the type, put among the sliders: Codex, 1 Jan, wrote "why" into the params of g.add in a script)
        if (!p && ['why', 'title', 'block', 'name'].includes(k)) { say(id, `"${k}" stands beside "type", not in "params", so here it does nothing (in a script: the third argument of g.add, { id, x, y, ${k} }; or --do '${id}.${k}=…')`); continue; }
        if (!p) { say(id, `${d.title} has no slider "${k}", so it does nothing${meant(k, names)}`); continue; }
        if (typeof p.v !== 'number' || p.choice || p.hidden || !Number.isFinite(+v)) continue;
        const { min, max } = limitsOf(p, (q) => n.params?.[q] ?? d.params[q]?.v);
        if (Math.max(min - v, v - max) > FAR * (max - min)) say(id, `${d.title}: "${k}" is ${round(v)}, and the slider runs from ${min} to ${max}`);
        // A share from 0 to 1 past its end is no more of it (a node of the mesh layer; Codex, 1 Jan: a Poly Extrude "inset" of 1.2, as if it were a size, made every window a spike)
        else if ((d.in || []).some((i) => i.type === 'mesh') && min === 0 && max === 1 && !p.soft && (v > 1 || v < 0)) say(id, `${d.title}: "${k}" is ${round(v)}, and it is a share from 0 to 1 (${p.help || 'not a size'})`);
      }
      // A rule per copy, on a node there is only one of.
      if (n.vary && !n.bypass && timesOf(n.params?.in || '', layouts) < 2) say(id, `${d.title}: "vary" gives every copy another number, and there is one of this node. Set "in" to a block that a Layout has more than once`);
      // Half a block: it runs, and forgets everything at every step. (A Begin names its End in the node itself, not with a wire.)
      if (!n.bypass && d.begin && !n.block) { const end = library[d.pair]; say(id, `${d.title}: it does not say which ${end?.title || 'End'} it belongs to, so it remembers nothing. Give the node a "block" beside its "type", with the id of its ${end?.title || 'End'}: "block": "${Object.keys(nodes).find((k) => nodes[k].type === d.pair && !Object.values(nodes).some((b) => b.block === k)) || 'the id'}"`); }
      // Only of a node that is in use: one that was just put down is not wrong yet.
      if (goesOn.has(id) && !n.bypass) for (const name of Object.hasOwn(NEEDS, n.type) ? NEEDS[n.type] : []) {
        const i = d.in.find((x) => x.name === name);
        if (i && !into(id, name)) say(id, `${d.title}: nothing is wired into "${name}", so it gives nothing${i.help ? ` (${i.help})` : ''}`);
      }
      if (goesOn.has(id) && !n.bypass && Object.hasOwn(SOME, n.type) && !SOME[n.type].some((k) => into(id, k))) say(id, `${d.title}: nothing is wired into ${SOME[n.type].map((k) => `"${k}"`).join(', ')}, so it changes nothing`);
      // A Blend with only "a" and a "mask": nothing comes on top, so "over" changes nothing and "multiply" makes the masked
      // place black. (Codex round 31 Dec: a noise "masked by a circle" this way came out black inside the circle, and
      // check and look said nothing; "mix" with an empty b is a fade to nothing, which is a way to cut out, so not here.)
      if (goesOn.has(id) && !n.bypass && n.type === 'blend' && into(id, 'a') && !into(id, 'b') && (n.params?.mode ?? 'over') !== 'mix') say(id, `${d.title}: nothing is wired into "b", so nothing comes on top of "a"${into(id, 'mask') ? ' where the mask lets it through' : ''} ("${n.params?.mode ?? 'over'}" with nothing${/^(multiply|min)$/.test(n.params?.mode ?? 'over') ? ' makes that place black' : ' leaves a as it is'}). To show a picture only inside a shape: wire the shape into "b" with "multiply", or the picture into "b" and the shape into "mask" with "over"; or "mix" from a to nothing by the mask`);
    }
    // A wide Blur on the grid of the canvas ("full", or "auto", which is full for a wide one): it reads 65 places at every
    // cell however wide it is, and from WIDE_BLUR px its steps are farther apart than a cell of half the size, so "half"
    // draws nearly the same picture with a quarter of the cells (measured: plan/cables-lessons-1-jan-2027.md).
    for (const [id, n] of Object.entries(nodes)) {
      if (n.type !== 'blur' || n.bypass || !goesOn.has(id) || into(id, 'p:radius') || into(id, 'drive')) continue;
      const d = defOf(n, library), grid = n.params?.grid ?? d.params.grid?.v, r = +(n.params?.radius ?? d.params.radius.v), px = (n.params?.unit ?? d.params.unit?.v) === '%' ? r * 10.8 : r;
      if ((grid === 'full' || grid === 'auto') && px >= WIDE_BLUR) say(id, `Blur: a radius of ${Math.round(px)} px on the grid of the canvas ("${grid}"). On "half" it is nearly the same picture with a quarter of the cells to work out, each read as often`, { label: 'Grid: half', key: 'grid', value: 'half' });
    }
    // A node that looks around a place (Volume Blur, Volume Measure) asks the volume before it many times. Behind a grid
    // (a Block Begin, a Cache, a Volume Grow) that is cheap; behind a chain of volume nodes the whole chain runs each time.
    const KEPT = ['blockbegin', 'cache', 'volumegrow', 'pointstovolume', 'smoke3d', 'fluid3d', 'meshin', 'timevolume'];
    const chain = (id, seen = new Set()) => {
      const n = nodes[id], d = n && defOf(n, library);
      if (!d || seen.has(id) || KEPT.includes(n.type)) return 0;
      seen.add(id);
      const ins = d.in.filter((i) => i.type === 'volume' || (i.takes && [].concat(i.takes).includes('volume'))).map((i) => into(id, i.name)).filter(Boolean);
      const vol = Object.values(d.outs || {}).some((o) => o.type === 'volume') || ins.length;
      return vol ? 1 + ins.reduce((s, w) => s + chain(w.from[0], seen), 0) : 0;
    };
    for (const [id, n] of Object.entries(nodes)) {
      if (n.bypass || !Object.hasOwn(ASKS, n.type) || !goesOn.has(id)) continue;
      const d = defOf(n, library), w = into(id, 'volume'), times = ASKS[n.type]((k) => n.params?.[k] ?? d.params[k]?.v), long = w ? chain(w.from[0]) : 0;
      if (times > 1 && long >= LONG) say(id, `${d.title}: it asks the ${long} volume nodes before it ${times} times at every place, which is slow. Put a Cache right before it, or use it right behind a Block Begin`);
    }
    // A Volume Advect in a block asks the picture in "velocity" at every cell: behind a Cache that is one look at a grid.
    for (const [id, n] of Object.entries(nodes)) {
      const w = n.type === 'volumeadvect' && !n.bypass && goesOn.has(id) && into(id, 'velocity'), d = w && defOf(nodes[w.from[0]], library);
      if (d && !d.hold && !d.state && d.outs?.[w.from[1]]?.type !== 'volume' && nodes[w.from[0]].type !== 'cache') say(id, `Volume Advect: "velocity" comes from ${d.title}, which is worked out again at every cell of the block (slow to build on WebGL2). Put a Cache between the two`);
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
    // A Director into the "state" of a node: a state of it that the node has no state of that name for goes by its number.
    for (const id of Object.keys(nodes)) {
      const dir = nodes[id]?.states && directorInto(g, id, library);
      if (dir?.missing.length) say(id, `the Director ${dir.from} has ${dir.missing.map((s) => `"${s}"`).join(', ')}, and this node no state of ${dir.missing.length > 1 ? 'those names' : 'that name'}: there it goes by number. Name a state of this node the same, or the state of the Director`);
    }
    for (const [id, n] of Object.entries(nodes)) if (n.type === 'subnet') level([...path, id]);
  })([]);
  return found;
}
