// bbops live — Mesh Mirror (plan/sop-layer-28-dec-2026.md): a mesh mirrored over the planes of X, Y and Z (any of them at
// once: two, four or eight copies) or over a plane of its own, live: a sum per triangle, no cook. A mirrored triangle has
// its corners the other way round (b and c change places, with what lies on them), so its front stays its front, and its
// normals are mirrored with it. Corners within "weld" of a plane are put on it, on both sides, so the seam closes.

import { UNIT } from './box.js';
import { SOP, MESH_IN, GROUP_PARAMS, groupTest, maskOf, capOf, madeParams, madeName } from './sop.js';

const AXES = ['x', 'y', 'z'];
// The copies, as masks of the axes mirrored (1 x, 2 y, 4 z): every combination of the axes that are on, 0 (as it comes in)
// only with "keep" on. A plane of its own: 0 and 1.
export function mirrorsOf(get) {
  if (String(get('plane')) === 'own') return get('keep') === 'off' ? [1] : [0, 1];
  const on = AXES.map((k, j) => (get(k) === 'on' ? 1 << j : 0)).reduce((a, b) => a | b, 0), out = [];
  for (let m = 0; m < 8; m++) if ((m & ~on) === 0 && (m || get('keep') !== 'off')) out.push(m);
  return out.length ? out : [0];
}
const ONOFF = (v, help) => ({ v, choice: ['on', 'off'], when: { plane: ['axes'] }, help });

export const meshMirror = {
  ...SOP, group: 'Points', title: 'Mesh Mirror', added: '2026-12-28',
  also: ['Mirror', 'Symmetry', 'Symmetrize', 'Reflect', 'Mirror SOP', 'Flip mesh', 'Kaleidoscope', 'Half model'],
  help: 'Mirrors a mesh over the planes of X, Y and Z through a point, any of them at once (two, four or eight copies), or over a plane of its own. ' +
    'Model one half, or a quarter, and the rest follows as you change it, live. The mirrored triangles face outwards as the originals do, with their normals mirrored, and are in the group "mirror" (its name under Writes groups). ' +
    '"weld" puts the corners near a plane onto it on both sides, so the seam is closed and the light runs smoothly over it; the corners stay two (a weld into one is a cook: a Mesh Compact after it). ' +
    'With "only" it mirrors the faces of one group alone. What crosses a plane is mirrored as it is: cut it first, or let "weld" close a seam that touches.',
  uses: ['half a vase or a mask modelled once and mirrored over X, then pushed out by a Poly Extrude', 'a star of eight from one piece, mirrored over X, Y and Z at once'],
  in: [MESH_IN],
  types: { mesh: 'mesh' },
  params: {
    plane: { v: 'axes', choice: ['axes', 'own'], help: '"axes": over the planes of X, Y and Z through the point below, those that are on. "own": over one plane through the point, turned by "turn" and "tilt"' },
    x: ONOFF('on', 'mirror left to right (over the plane upright through the point, across the canvas)'),
    y: ONOFF('off', 'mirror top to bottom'),
    z: ONOFF('off', 'mirror front to back (towards you and away)'),
    turn: { when: { plane: ['own'] }, v: 0, min: -360, max: 360, soft: [-180, 180], help: 'for "own": the way the plane faces, around the upright axis, in degrees (0: as X)' },
    tilt: { when: { plane: ['own'] }, v: 0, min: -90, max: 90, help: 'for "own": how far the way it faces tips up or down, in degrees' },
    keep: { v: 'on', choice: ['on', 'off'], help: '"on": the mesh as it comes in and its mirror. "off": only what is mirrored' },
    px: { label: 'point x', v: 50, min: -100, max: 200, soft: [0, 100], help: 'where the planes go through, in % of the canvas width' },
    py: { label: 'point y', v: 50, min: -100, max: 200, soft: [0, 100], help: 'in % of the canvas height' },
    pz: { label: 'point z', v: 0, min: -400, max: 400, soft: [-100, 100], help: 'in % of the canvas height, above 0 towards you' },
    distance: { v: 0, min: -200, max: 200, soft: [-50, 50], help: 'how far each plane is moved from the point along the way it faces, in % of the canvas height (as the distance of Houdini\'s Mirror)' },
    weld: { v: 0, min: 0, max: 10, soft: [0, 2], help: 'corners nearer to a plane than this (in % of the canvas height) are put on it, on both sides, and their smooth normals lie along it: the seam closes. 0 leaves them' },
    flipuv: { label: 'flip uv', v: 'off', choice: ['off', 'on'], help: '"on": a mirrored triangle has its picture mirrored too (u becomes 1 - u), so a word on it reads backwards as in a mirror. "off": the same picture, read the right way' },
    ...GROUP_PARAMS,
    ...madeParams('meshmirror'),
  },
  after: ['polyextrude', 'rendermesh', 'meshcompact'],
  icon: '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 6 4 12l5 6z"/><path d="M15 6l5 6-5 6z"/>',
  count: (get, input, level) => Math.min(capOf(level), input('mesh') * mirrorsOf(get).length),
  out: {
    mesh: (c) => {
      c.lib('notri'); c.lib('sopkit');
      const own = c.choice('plane') === 'own', list = mirrorsOf((k) => c.choice(k)), n = list.length, only = c.choice('only') !== 'all';
      const mirror = maskOf(c, madeName(c, 'mirror'));
      const sOf = list.map((m, j) => (m ? `  if (j == ${j}u) { s = ${m}u; }\n` : '')).join('');
      // over the planes: what flips (axes), or the way the plane faces (own)
      const flip = own ? '' : '  let f: vec3f = vec3f(select(1.0, -1.0, (s & 1u) != 0u), select(1.0, -1.0, (s & 2u) != 0u), select(1.0, -1.0, (s & 4u) != 0u));\n';
      const at = (p) => (own ? `(${p} - 2.0 * dot(${p} - o, pn) * pn)` : `(o + (${p} - o) * f)`);
      const dir = (v) => (own ? `(${v} - 2.0 * dot(${v}, pn) * pn)` : `(${v} * f)`);
      const weld = c.u('weld');
      const snap = own
        ? (p, sn) => `  { let d: f32 = dot(${p} - o, pn); if (abs(d) < w) { ${p} = ${p} - d * pn; ${sn} = normalize(${sn} - dot(${sn}, pn) * pn + vec3f(0.0, 0.0, 0.0000001)); } }\n`
        : (p, sn) => AXES.map((k, j) => (c.choice(k) === 'on' ? `  if (abs(${p}.${k} - o.${k}) < w) { ${p}.${k} = o.${k}; ${sn}.${k} = 0.0; ${sn} = normalize(${sn} + vec3f(0.0, 0.0, 0.0000001)); }\n` : '')).join('');
      return `  let m: u32 = max(u32(${c.trisMany('mesh')} + 0.5), 1u);
  let j: u32 = i / m;
  let r: u32 = i - j * m;
  if (j >= ${n}u) { return noTri(i); }
  var t: Tri = ${c.tris('mesh')}(r);
  if (t.obj < 0.5) { return noTri(i); }
  var s: u32 = 0u;
${sOf}${own ? `  let ay: f32 = radians(${c.u('turn')});
  let ax: f32 = radians(${c.u('tilt')});
  let pn: vec3f = vec3f(cos(ax) * cos(ay), sin(ax), cos(ax) * sin(ay));
  let o: vec3f = vec3f(U.grid * vec2f(${c.u('px')}, ${c.u('py')}) * 0.01, ${c.u('pz')} * ${UNIT}) + pn * ${c.u('distance')} * ${UNIT};
` : `  let o: vec3f = vec3f(U.grid * vec2f(${c.u('px')}, ${c.u('py')}) * 0.01, ${c.u('pz')} * ${UNIT}) + vec3f(${c.u('distance')} * ${UNIT});
`}${only ? `  if (!(${groupTest(c)})) { if (j == 0u) { return t; } return noTri(i); } // (a face of another group stays as it is, once, and is not mirrored)
` : ''}  // the seam: corners near a plane go onto it, on both sides
  let w: f32 = max(${weld}, 0.0) * ${UNIT};
  if (w > 0.0) {
${snap('t.a', 't.sa')}${snap('t.b', 't.sb')}${snap('t.c', 't.sc')}  }
  if (s == 0u) { return t; }
  let face: f32 = sopFace(t, r) + f32(j) * f32(m);
${flip}  let a: vec3f = ${at('t.a')};
  let b: vec3f = ${at('t.b')};
  let cc: vec3f = ${at('t.c')};
  // (mirrored once or three times the corners go round the other way: b and c change places, the edges with them)
  let odd: bool = ${own ? 'true' : '((s & 1u) ^ ((s >> 1u) & 1u) ^ ((s >> 2u) & 1u)) == 1u'};
  let u: u32 = u32(t.edge + 0.5);
  var e: u32 = u;
  if (odd) { e = (u & ~45u) | ((u & 1u) << 2u) | ((u & 4u) >> 2u) | ((u & 8u) << 2u) | ((u & 32u) >> 2u); }
  var o2: Tri = t;
  o2.a = a;
  o2.b = select(b, cc, odd); o2.c = select(cc, b, odd);
  o2.na = ${dir('t.na')}; o2.nb = select(${dir('t.nb')}, ${dir('t.nc')}, odd); o2.nc = select(${dir('t.nc')}, ${dir('t.nb')}, odd);
  o2.sa = ${dir('t.sa')}; o2.sb = select(${dir('t.sb')}, ${dir('t.sc')}, odd); o2.sc = select(${dir('t.sc')}, ${dir('t.sb')}, odd);
  o2.tb = select(t.tb, t.tc, odd); o2.tc = select(t.tc, t.tb, odd);
  o2.kb = select(t.kb, t.kc, odd); o2.kc = select(t.kc, t.kb, odd);
${c.choice('flipuv') === 'on' ? '  o2.ta.x = 1.0 - o2.ta.x; o2.tb.x = 1.0 - o2.tb.x; o2.tc.x = 1.0 - o2.tc.x;\n' : ''}  o2.edge = f32(e);
  o2.face = face;
  o2.group = t.group${mirror !== '0u' ? ` | ${mirror}` : ''};
  return o2;`;
    },
  },
  many: { mesh: (c) => `  return ${c.trisMany('mesh')} * ${mirrorsOf((k) => c.choice(k)).length}.0;` },
  pick: { mesh: (c) => { const n = mirrorsOf((k) => c.choice(k)).length; return `  let j: u32 = min(u32(u * ${n}.0), ${n - 1}u);
  return j * max(u32(${c.trisMany('mesh')} + 0.5), 1u) + ${c.trisPick('mesh')}(fract(u * ${n}.0));`; } },
};
