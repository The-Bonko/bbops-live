// bbops live — Adjust nodes on a volume.
//
// A Math, a Function, a Remap, a Ramp work on the numbers of a picture, and with Points in their first input on one
// number of every point (perpoint.js). With a volume in that input they do the same sum on one row of the volume, at
// every place in space: "on" picks the row that is read, "to" the row that gets the answer. Every other row goes
// through as it was. A volume is a function of a place (volume.js), so this costs no pass and no memory: it is a few
// lines in the kernel of whoever reads the volume.
//
//   distance   the row "sdf", in % of the canvas height: Math "subtract" 2 makes a shape 2% thicker all round
//   density    how much there is, 1 inside: the row a noise in space fills (the output "volume" of a Noise)
//   heat       how hot it is
//   colour     the colour of the shape
//   age        how many seconds ago the place filled up: only a block that keeps a volume knows (volumeblock.js)
//
// Whatever else is wired in (the b of a Math, the mask) is read at the same place: of a picture the pixel straight
// behind that place, of a volume its density. So a Noise in space in "b" is a number that differs per place, and a
// shape in "mask" is 1 inside that shape.
//
// The node itself is written once and knows nothing of this. Each one gets an engine (fronts.js): the same node under
// "vol" + its name, with a volume as its first input, that puts the node's own kernel text around the row. So the nodes
// that look through a chain of volumes (is there a colour in it, which box keeps it) see through it as through any
// volume node, and a graph without a volume on such a node keeps its kernels to the letter.

import { UNIT } from './box.js';
import { ON_VOLUME } from './fronts.js';

export const ROWS = { distance: 'sdf', density: 'density', heat: 'heat', colour: 'color', age: 'age' };
const PARAMS = (per) => ({
  von: { volume: true, label: 'on', v: 'distance', choice: Object.keys(ROWS),
    help: 'A volume: which row of it the node works on, at every place in space. "distance": how far a place is from the surface, in % of the canvas height, below 0 inside. "density": how much there is, 1 inside (what a Noise gives as a volume). "heat": how hot it is. "colour": the colour of the shape. "age": how many seconds ago a place filled up, in a volume that comes out of a block (Block End) or a Volume Trail' },
  vto: { volume: true, label: 'to', v: per.fresh ? 'colour' : 'same', choice: ['same', ...Object.keys(ROWS)],
    help: 'A volume: the row that gets the answer. "same" puts it back where it came from; another row leaves the one that was read as it is. A Ramp on "distance" to "colour" paints rings around a shape, a Remap on "distance" to "density" turns a solid into smoke' },
});
const rowOf = (c) => ROWS[c.choice('von')] || 'sdf';
const toOf = (c) => (c.choice('vto') === 'same' ? rowOf(c) : ROWS[c.choice('vto')] || rowOf(c));

// The engine of one node: def, with "first" (its first input) a volume and "out" its one output.
function engine(def, first, out, masked) {
  const row = (name) => (c) => {
    const src = (r) => `${c.vol(first, r)}(p)`;
    if (toOf(c) !== name) return `  return ${src(name)};`;
    const on = rowOf(c), has = on === 'color' ? 'color' : 'mono';
    const solid = (k) => k !== first && c.wired(k) && c.typeOf(k) === 'volume';
    // The node's own text asks for its source: here that is the row at this place ("given"). Another volume that is
    // wired in is its density at this place ("at"), a picture the pixel behind it.
    const inner = Object.assign(Object.create(c), {
      typeOf: (k) => (k === first ? has : solid(k) ? 'mono' : c.typeOf(k)),
      in: (k, where) => (k === first ? c.convert('given', has, def.in[0].type || 'any') : solid(k) ? `vec4f(${c.vol(k, 'density')}(at).x)` : c.in(k, where, !where || where === 'p' ? 'at' : null)), // (a field in space reads this place, at)
    });
    const t = def.types?.[out]?.type ?? def.types?.[out] ?? 'mono';
    const type = typeof t === 'string' ? t : t.param ? c.choice(t.param) : t.from ? inner.typeOf(t.from) : ['color', 'vector'].find((x) => t.widest.some((i) => inner.typeOf(i) === x)) || 'mono';
    const sum = c.fn(`${name}_sum`, 'vec4f', () => def.out[out](inner), ', given: vec4f, at: vec3f');
    const given = on === 'sdf' ? `vec4f(${src('sdf')}.x / ${UNIT})` : on === 'color' ? `vec4f(${src('color')}.rgb, 1.0)` : `vec4f(${src(on)}.x)`;
    const one = `${c.convert('r', type, 'mono')}.x`;
    const put = name === 'sdf' ? `vec4f(${one} * ${UNIT})` : name === 'color' ? (type === 'color' ? 'vec4f(r.rgb, 1.0)' : `vec4f(vec3f(${one}), 1.0)`) : `vec4f(${one})`;
    const mask = !masked || !c.wired('mask') ? '' : solid('mask') ? `${c.vol('mask', 'density')}(p).x` : `${c.in('mask', 'p.xy', 'p')}.x`;
    return `  let r: vec4f = ${sum}(p.xy, ${given}, p);
  return ${mask ? `mix(${src(name)}, ${put}, clamp(${mask}, 0.0, 1.0))` : put};`;
  };
  return {
    ...def, hidden: true, perPoint: undefined, perVolume: undefined, reads: undefined, names: undefined, uses: undefined, fresh: undefined, gizmo: undefined, grow: def.grow,
    in: [{ ...def.in[0], type: 'volume', takes: undefined }, ...def.in.slice(1), ...(masked ? [{ name: 'mask', type: 'mono', label: 'mask', takes: 'volume' }] : [])],
    types: { [out]: 'volume' }, out: { [out]: () => '' }, mask: false,
    params: Object.fromEntries(Object.entries(def.params).filter(([, p]) => !p.points).map(([k, p]) => [k, p.volume ? { ...p, volume: undefined } : p])),
    // (it has a colour of its own once the answer goes to that row)
    tinted: (node) => (node.params?.vto ?? def.params.vto.v) === 'colour' || ((node.params?.vto ?? def.params.vto.v) === 'same' && (node.params?.von ?? 'distance') === 'colour'),
    volume: { through: first, ...Object.fromEntries(Object.values(ROWS).map((r) => [r, row(r)])) },
  };
}

// Give every Adjust node that works per point (and not on a time, or on a colour alone) its parameters for a volume,
// let its inputs take one, and add its engine to the library. masks(def): does the compiler add a "mask" input to it?
export function joinVolumes(nodes, masks) {
  for (const [type, d] of Object.entries(nodes)) {
    if (!d.perPoint || d.perPoint.time || d.perPoint.only || d.hidden) continue;
    const outs = Object.keys(d.out || {});
    if (outs.length !== 1 || !d.in?.length) continue;
    const add = PARAMS(d.perPoint), twice = Object.keys(add).filter((k) => d.params?.[k]);
    if (twice.length) throw new Error(`${type}: "${twice.join(', ')}" is taken by pervolume.js`);
    d.params = { ...add, ...d.params };
    d.perVolume = true;
    d.in = d.in.map((i, k) => (k ? (!i.type || i.type === 'any' || i.type === 'mono') && !i.takes ? { ...i, takes: 'volume' } : i : { ...i, takes: ['points', 'volume'] }));
    d.help += ' And it takes a volume: then it works on one row of it at every place in space ("on"), and "to" says which row gets the answer.';
    nodes[ON_VOLUME + type] = engine(d, d.in[0].name, outs[0], masks(d) || !!d.perPoint.fresh); // (a Ramp on a volume has a mask too: paint only there)
  }
}
