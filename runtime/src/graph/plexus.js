// bbops live — Plexus: a recipe (recipes.js) of the example of the same name (studio/examples/bouwdoos.js), with four
// sliders outside (plan/heavy-nodes-as-recipes-28-dec-2026.md, C).
//
// The blocks: a Point Pattern lays the points, a Points block lets them drift on a slow curl (Point Force, also pushed
// by the Pointer) and come in again at the other edge (Point Collide on wrap); Links on nearest and live joins every
// point to its nearest within "reach" in every step, so links come and go; one Link Lines draws them, fading as they grow
// long, a second one on triangles fills the faces between three linked points for a Render Sheet; a Render Points draws
// the points. Three Blends add it all over the ground.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const INK = [0.0314, 0.0353, 0.0431], LIME = [0.8667, 1, 0.4588];
const word = (params, k) => { const p = PLEXUS.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) || (typeof p.v === 'number' && !Number.isFinite(+v)) ? p.v : typeof p.v === 'number' ? +v : v; };
// (the sliders that are numbers on the blocks; "points" makes the Point Pattern anew)
const LIVE = ['reach', 'fill', 'drift'];

export const PLEXUS = {
  moves: true,
  group: 'Recipes', title: 'Plexus', rule: 'scene', added: '2026-12-28', topics: ['Particles', 'Recipes'], after: ['blend', 'glow'],
  icon: '<circle cx="5" cy="6" r="1.5"/><circle cx="18" cy="5" r="1.5"/><circle cx="12" cy="13" r="1.5"/><circle cx="4" cy="19" r="1.5"/><circle cx="19" cy="18" r="1.5"/><path d="M6.4 6.6l4.4 5.4M16.7 5.7l-3.8 6M5.2 17.8l5.6-3.8M13.4 13.8l4.3 3.5M5 7.5v10M18.6 6.5l.3 10"/>',
  also: ['Network', 'Constellation', 'Web', 'Nodes and lines', 'Connect the dots', 'Mesh', 'Particles linked', 'Neural', 'Data network', 'Plexus effect'],
  help: 'Drifting points, each linked to its nearest within "reach" as they move, with faint triangles between three that are linked to each other. Move the mouse through it and the points are pushed the way it goes. ' +
    'Inside are a Point Pattern, a Points block with a Point Force and a Point Collide on wrap, Links on nearest and live, two Link Lines (lines and triangles), a Render Lines, a Render Sheet and a Render Points: press I to see them, and "Make editable" to lay the points on a Text or a photo instead.',
  uses: ['a slowly drifting network behind a title', 'a constellation that the visitor of a screen pushes around with a hand'],
  in: [],
  types: { out: 'color', points: 'points' },
  outs: { points: { help: 'the drifting points, for more of your own' } },
  params: {
    points: { v: 360, min: 3, max: 20000, soft: [20, 2000], step: 1, port: false, fixed: true, help: 'how many points drift' },
    reach: { v: 150, min: 1, max: 1000, soft: [20, 400], px: true, help: 'how long a link can be, in pixels: a link fades out before it breaks' },
    nearest: { v: '3', choice: ['1', '2', '3', '4'], fixed: true, help: 'to how many of its nearest points every point is linked' },
    fill: { v: 0.16, min: 0, max: 1, help: 'how strong the triangles between three linked points are: 0 none' },
    drift: { tab: 'Look', v: 60, min: 0, max: 600, soft: [0, 200], help: 'how hard the slow curl pushes the points' },
    colour: { tab: 'Look', v: LIME, port: false, fixed: true, help: 'the colour of the points, the lines and the triangles' },
    ground: { tab: 'Look', v: INK, port: false, fixed: true, help: 'the colour behind it' },
  },
  presets: [
    { name: 'Network', help: 'the plexus as it comes: three links each, faint faces', params: {} },
    { name: 'Constellation', help: 'few points far apart, single long lines and no faces', params: { points: 90, reach: 260, nearest: '2', fill: 0 } },
    { name: 'Web', help: 'many points close together, every one linked to four, a dense web', params: { points: 1200, reach: 80, nearest: '4', fill: 0.08 } },
    { name: 'Crystal', help: 'bright faces between the points, hardly drifting', params: { points: 220, reach: 220, nearest: '4', fill: 0.45, drift: 12 } },
  ],
  out: { out: out.out, points: out.out },
  inside: 'made',
};

export function plexus(params) {
  const points = Math.max(3, Math.round(word(params, 'points'))), nearest = word(params, 'nearest'), colour = word(params, 'colour'), ground = word(params, 'ground');
  return keep('plexusweb', [points, nearest, JSON.stringify(colour), JSON.stringify(ground)], () => {
    const g = sketch(), d = PLEXUS.params;
    g.put('in', 0, 1, 'subin', { ports: [], knobs: knobs({ params: Object.fromEntries(LIVE.map((k) => [k, d[k]])) }) });
    g.put('lay', 1, 0, 'pattern', { params: { pattern: 'random', count: points, width: 190, height: 110, size: 3.5, colour } });
    g.put('begin', 2, 0, 'pointsbegin', { block: 'end', params: { number: 'as source', life: 0, stagger: 0 } }); g.wire('lay', 'begin', 'source');
    g.put('hand', 2, 1.2, 'pointer');
    g.put('drift', 3, 0, 'pointforce', { params: { y: 0, strength: 2, most: 2500, noise: 'curl', push: 60, nscale: 420, nspeed: 0.04 } });
    g.wire('begin', 'drift', 'points'); g.wire(['hand', 'motion'], 'drift', 'force'); g.knob('drift', 'drift', 'push');
    g.put('wrap', 4, 0, 'pointcollide', { params: { edges: 'wrap' } }); g.wire('drift', 'wrap', 'points');
    g.put('end', 5, 0, 'pointsend', { params: { drag: 0.8, fade: 0 } }); g.wire('wrap', 'end', 'points');
    g.put('links', 6, 1.2, 'links', { params: { join: 'nearest', nearest, live: 'on' } }); g.wire('end', 'links', 'points'); g.knob('reach', 'links');
    g.put('lines', 7, 0, 'linklines', { params: { shape: 'straight', segments: '4', width: 1.4, fade: 'on', whole: 0.3, thin: 0.6 } });
    g.put('faces', 7, 1.2, 'linklines', { params: { draw: 'triangles', fade: 'on', whole: 0.2 } });
    for (const id of ['lines', 'faces']) { g.wire('end', id, 'points'); g.wire('links', id, 'links'); g.knob('reach', id, 'far'); }
    g.knob('fill', 'faces');
    g.put('drawlines', 8, 0, 'renderlines', { params: { width: 1, grid: 'picture' } }); g.wire('lines', 'drawlines', 'points');
    g.put('drawfaces', 8, 1.2, 'rendersheet'); g.wire('faces', 'drawfaces', 'points');
    g.put('drawpoints', 8, 2.4, 'renderpoints', { params: { shape: 'disc', blend: 'add', grid: 'picture' } }); g.wire('end', 'drawpoints', 'points');
    g.put('ground', 8, 3.6, 'colour', { params: { colour: ground } });
    g.put('withfaces', 9, 1.8, 'blend', { params: { mode: 'add' } }); g.wire('ground', 'withfaces', 'a'); g.wire('drawfaces', 'withfaces', 'b');
    g.put('withlines', 9, 0.6, 'blend', { params: { mode: 'add' } }); g.wire('withfaces', 'withlines', 'a'); g.wire('drawlines', 'withlines', 'b');
    g.put('all', 10, 1.2, 'blend', { params: { mode: 'add' } }); g.wire('withlines', 'all', 'a'); g.wire('drawpoints', 'all', 'b');
    g.put('out', 11, 1.2, 'subout', { ports: [{ name: 'out' }, { name: 'points' }] }); g.wire('all', 'out', 'out'); g.wire('end', 'out', 'points');
    // (more than fifteen nodes: the motion as a part with a name, CONCEPT.md "The library is blocks")
    g.fold('motion', 'Drift', 'the points drift on a slow curl, are pushed by the mouse and come in again at the other edge', ['begin', 'hand', 'drift', 'wrap', 'end'], 2, 0);
    return { nodes: g.nodes, wires: g.wires };
  });
}
