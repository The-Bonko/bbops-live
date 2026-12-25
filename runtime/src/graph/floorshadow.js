// bbops live — Floor Shadow: a recipe (recipes.js) that gives points a soft shadow on a floor under them or on a wall
// behind them.
//
// A Render Points sees the points after the camera, flat on the screen, so it cannot know how high a point is above a
// floor. This works where they still stand in space: a Point Code lays every point on the plane along the light ("onto":
// the floor under them or the wall behind them), the higher above it the further, the larger and the fainter; a Render
// Points draws them as soft dark blobs through the same camera. What comes out is the shadow alone, with its alpha, to
// lay under the points with a Blend.

import { keep, knobs, sketch } from './made.js';

const out = { out: () => '  return vec4f(0.0);' };
const word = (def, params, k) => { const p = def.params[k], v = params?.[k]; return v === undefined || (p.choice && !p.choice.includes(v)) ? p.v : v; };

// The code of the Point Code (places and sizes of points are in cells of the grid, U.cell CSS pixels each): the sliders are {name v}, so the knobs of the recipe reach them (n1 … n6, in this order).
const CODE = {
  floor: `// On the floor: a plane "at" % of the canvas below the middle, the light from "angle" around and "elevation" up.
let mid: vec2f = U.grid * 0.5;
let floorY: f32 = mid.y + {at 30} * 0.01 * U.grid.y;
let high: f32 = max(floorY - q.pos.y, 0.0);
let ang: f32 = {angle -40} * 0.01745329;
let rise: f32 = clamp({elevation 55}, 5.0, 89.0) * 0.01745329;
q.pos = vec3f(q.pos.x + cos(ang) * high / tan(rise), floorY, q.pos.z + sin(ang) * high / tan(rise));`,
  wall: `// On the wall: a plane "at" % of the canvas behind the middle, the light from "angle" in the plane of the screen and "elevation" from the front.
let back: f32 = -{at 30} * 0.01 * U.grid.y;
let high: f32 = max(q.pos.z - back, 0.0);
let ang: f32 = {angle -40} * 0.01745329;
let rise: f32 = clamp({elevation 55}, 5.0, 89.0) * 0.01745329;
q.pos = vec3f(q.pos.xy + vec2f(cos(ang), -sin(ang)) * high / tan(rise), back);`,
};
const BLOT = `
// The higher above the plane, the larger and the fainter the blot.
let far: f32 = high / max(0.25 * U.grid.y, 1.0);
q.size = max(q.size, 1.0 / U.cell) + {blur 12 0 200} / U.cell * far;
let dark: f32 = {darkness 0.05 0 1} / (1.0 + {fade 1 0 10} * far);
q.col = vec4f(0.0, 0.0, 0.0, dark);
q.vel = vec3f(0.0);`;

export const FLOORSHADOW = {
  group: 'Recipes', title: 'Floor Shadow', also: ['Point shadow on floor', 'Particle shadow', 'Swarm shadow', 'Shadow catcher', 'Shadow on the ground', 'Shadow on a wall', 'Contact shadow', 'Cast shadow'],
  help: 'The soft shadow of points on a floor under them or on a wall behind them, as a picture with its alpha. Wire the same points as the Render Points that draws them, and the same Camera; lay what comes out under them with a Blend. ' +
    'The higher a point is above the floor, the further its shadow falls, and the larger and fainter it is. Inside are a Point Code and a Render Points: press I to see them, and "Make editable" to change more.',
  uses: ['a swarm of specks that casts a soft shadow on the floor as it turns', 'confetti that falls and finds its shadow on a paper wall behind it'],
  topics: ['Particles', '3D'], after: ['blend'],
  icon: '<ellipse cx="12" cy="18" rx="7" ry="2.5"/><circle cx="9" cy="8" r="1.5"/><circle cx="14" cy="6" r="1.5"/><circle cx="13" cy="11" r="1.5"/>',
  in: [{ name: 'points', type: 'points', help: 'the points that cast the shadow: the same that go into the Render Points that draws them' },
    { name: 'camera', type: 'camera', help: 'the Camera the points are seen through; without one you look straight from the front, and only a wall makes sense' }],
  types: { out: 'color' },
  params: {
    onto: { v: 'floor', choice: ['floor', 'wall'], fixed: true, help: '"floor": a plane under the points, seen through the Camera. "wall": a plane behind them, such as the paper of a poster' },
    at: { v: 30, min: -200, max: 400, soft: [-50, 100], help: 'where the plane is: for a floor how far below the middle, for a wall how far behind it, in % of the canvas height' },
    angle: { v: -40, min: -180, max: 180, help: 'where the light comes from, in degrees around' },
    elevation: { v: 55, min: 5, max: 89, help: 'how high the light stands, in degrees: low gives long shadows' },
    blur: { v: 12, min: 0, max: 200, soft: [0, 60], help: 'how much larger the blot of a point gets, in pixels, a quarter of the canvas above the plane' },
    darkness: { v: 0.05, min: 0, max: 1, help: 'how dark the blot of one point is; many together make the shadow' },
    fade: { v: 1, min: 0, max: 10, help: 'how much fainter a blot gets the higher its point is above the plane' },
  },
  out,
  inside: 'made',
};
export function floorShadow(params) {
  const onto = word(FLOORSHADOW, params, 'onto');
  return keep('floorshadow', [onto], () => {
    const g = sketch();
    g.put('in', 0, 0, 'subin', { ports: FLOORSHADOW.in.map((i) => ({ name: i.name, help: i.help })), knobs: knobs(FLOORSHADOW) });
    g.put('lay', 1, 0, 'pointcode', { title: 'Laid on the plane', params: { code: CODE[onto] + BLOT } }); g.wire(['in', 'points'], 'lay', 'points');
    ['at', 'angle', 'elevation', 'blur', 'darkness', 'fade'].forEach((k, i) => g.knob(k, 'lay', `n${i + 1}`));
    g.put('draw', 2, 0, 'renderpoints', { params: { shape: 'gaussian', blend: 'over', soft: 1, grid: 'picture' } }); g.wire('lay', 'draw', 'points'); g.wire(['in', 'camera'], 'draw', 'camera');
    g.put('out', 3, 0, 'subout', { ports: [{ name: 'out' }] }); g.wire('draw', 'out', 'out');
    return { nodes: g.nodes, wires: g.wires };
  });
}
