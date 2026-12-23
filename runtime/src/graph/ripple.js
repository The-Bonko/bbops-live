// bbops live — the simulated wave of the Wave node.
//
// A Wave with mode "calculate" reads a map: how far every place is (Distance), and from that and the clock how
// long ago the wave passed. Nothing is remembered, so any moment can be worked out by itself. With mode "simulate"
// the wave is a surface that moves, as water in a tray: every place has a height and a speed, and is pulled towards
// the places around it. Each step goes on from the one before, so waves run through each other, bounce off what
// is hard to cross and off the edges, and stay curved around a corner.
//
// The grid holds for every cell: x the height, y how fast it changes (per second), z what still glows behind a wave.
//
// The surface is pulled by the wave equation, with the 9 cells of a stencil that is as good as even in all
// directions. A wave may not cross more than about half a cell in a step, so a fast one takes several rounds per
// step ("n", worked out by the runtime from "speed" and the size of a cell).
//
// In the graph nothing has to be wired differently: the seed (where a wave starts) and the cost (how slow the
// ground is) are taken from the Distance in front of it. resolveRipples does that while building, and gives such a
// Wave the type below. Behind any other distance a wave starts where that distance is 0.

const REACH = 0.5;  // of a cell, in one round
const MOST = 0.7;   // what the sum can take at all
const ROUNDS = 16;

export const RIPPLE_CHOICES = {
  mode: { v: 'calculate', choice: ['calculate', 'simulate'], help: '"calculate" works every moment out from the distance and the clock: exact, also when you jump through the time. "simulate" is a surface like water that goes on from the frame before: waves run through each other and bounce off slow ground and edges. It takes the seed and the cost from the Distance in front of it' },
  edges: { when: { mode: ['simulate'] }, v: 'open', choice: ['open', 'bounce'], help: 'what a wave does at the edge of the canvas: run off it, or come back' },
  grid: { when: { mode: ['simulate'] }, v: 'full', choice: ['fine', 'full', 'half'], help: 'how fine the surface is; "half" is cheaper, for wide waves' },
  gain: { when: { mode: ['simulate'] }, late: true, v: 4, min: 0.1, max: 20, help: 'how bright a low wave still is: a wave gets lower as its ring gets wider' },
};

export const rippleNode = ({ params, ports, help }) => ({
  ...ports, help,
  hidden: true, moves: true, // never in a graph: what a Wave with mode "simulate" is while building
  in: [...ports.in, { name: 'seed', type: 'mono', help: 'where a wave starts' }, { name: 'cost', type: 'mono', default: 'vec4f(1.0)', help: 'how slow the ground is' }],
  params: { ...params, n: { late: true, v: 1, hidden: true } }, // the rounds in a step, filled in by the runtime
  state: {
    blends: true, prec: 'f32',
    scale: (c) => ({ fine: 0.5, half: 2 })[c.choice('grid')] || 1,
    rounds: (get, cell) => Math.min(ROUNDS, Math.max(1, Math.ceil(get('speed') / cell / 60 / REACH))),
    step,
  },
  out: {
    front: (c) => `  return vec4f(1.0 - exp(-max(${c.grid}At(p).x, 0.0) * ${c.u('gain')}));`,
    trail: (c) => `  return vec4f(${c.grid}At(p).z);`,
  },
});

function step(c) {
  const g = c.grid, open = c.choice('edges') === 'open';
  const age = c.wired('age') ? `${c.in('age')}.x` : `U.time - floor(U.time / max(${c.u('period')}, 0.05)) * max(${c.u('period')}, 0.05)`;
  const seed = c.wired('seed') ? `${c.in('seed')}.x > 0.5` : c.wired('distance') ? `${c.in('distance')}.x < 0.5` : 'false';
  return `  let last: vec2i = vec2i(ceil(U.grid / ${c.scaleOfState})) - vec2i(1);
  let s: vec4f = ${g}Raw(c);
  let dt: f32 = U.dt / max(${c.u('n')}, 1.0);
  let speed: f32 = max(${c.u('speed')}, 0.01);
  // How much of a cell a wave crosses here in this round.
  let k: f32 = clamp(speed * dt / (U.cell * ${c.scaleOfState} * max(${c.in('cost')}.x, 0.05)), 0.0001, ${MOST});
  // Beyond the edge: ${open ? 'the surface goes on as if the wave had run off it' : 'the same height, so the wave comes back'}.
  let beyond: f32 = ${open ? 's.x - s.y * dt / k' : 's.x'};
  var pull: f32 = -20.0 * s.x;
  for (var j: i32 = 0; j < 9; j++) {
    if (j == 4) { continue; }
    let o: vec2i = vec2i(j % 3 - 1, j / 3 - 1);
    let q: vec2i = c + o;
    let w: f32 = select(4.0, 1.0, o.x != 0 && o.y != 0);
    var h: f32 = beyond;
    if (q.x >= 0 && q.y >= 0 && q.x <= last.x && q.y <= last.y) { h = ${g}Raw(q).x; }
    pull = pull + w * h;
  }
  let keep: f32 = exp(-speed / max(${c.u('reach')}, 1.0) * dt);
  var fast: f32 = (s.y + k * k * pull / 6.0 / max(dt, 0.000001)) * keep;
  var high: f32 = (s.x + fast * dt) * keep;
  // A wave starts: the seed goes up and then as far down, so no water is added and it is still again behind the wave.
  let age: f32 = ${age};
  let span: f32 = max(4.0 * ${c.u('front')}, 0.15);
  if (age >= 0.0 && age < span && ${seed}) {
    high = sin(6.2831853 * age / span) * sin(3.14159265 * age / span) * 1.3;
    fast = 0.0;
  }
${c.wired('age') ? '' : `  // "period" at 0: the seed never stops going up and down, as a finger that is kept in the water.
  if (${c.u('period')} <= 0.0 && ${seed}) {
    high = sin(6.2831853 * U.time / span) * 1.3;
    fast = 0.0;
  }
`}  let glow: f32 = max(s.z * exp(-dt / max(${c.u('trail')}, 0.001)), 1.0 - exp(-abs(high) * ${c.u('gain')}));
  return vec4f(high, fast, glow, 0.0);`;
}

// The graph with every simulated Wave as the node above; the same graph when there is none.
export function resolveRipples(graph) {
  const nodes = graph?.nodes || {}, mine = Object.entries(nodes).filter(([, n]) => n.type === 'wave' && n.params?.mode === 'simulate');
  if (!mine.length) return graph;
  const all = graph.wires || [], into = (id, name) => all.filter((w) => w.to[0] === id && w.to[1] === name).pop();
  const out = { ...graph, nodes: { ...nodes }, wires: [...all] };
  for (const [id, n] of mine) {
    out.nodes[id] = { ...n, type: 'ripple' };
    let w = into(id, 'distance');
    for (let i = 0; w && i < 20 && ['null', 'cache'].includes(nodes[w.from[0]]?.type); i++) w = into(w.from[0], 'source');
    const from = w?.from[0];
    if (nodes[from]?.type !== 'distance' || w.from[1] !== 'distance' || nodes[from].bypass) continue;
    out.wires = out.wires.filter((x) => !(x.to[0] === id && x.to[1] === 'distance'));
    for (const name of ['seed', 'cost']) { const x = into(from, name); if (x) out.wires.push({ ...x, to: [id, name] }); }
  }
  return out;
}
