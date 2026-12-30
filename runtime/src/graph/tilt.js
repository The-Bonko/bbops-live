// bbops live — Tilt: how far a phone or a tablet leans, as a Vector, to steer with.
//
// The runtime fills its two hidden numbers every picture from the motion sensor of the device (core/input.js, wantTilt;
// iOS asks the visitor on the first tap). Where there is no sensor (a computer, the studio) the pointer stands in for it,
// from the middle of the canvas, so a graph can be tried before it is on a phone. Like the pointer it is live input: it
// is not on the fixed step of what plays back.

export const tiltNode = {
  moves: true,
  group: 'Input', title: 'Tilt', added: '2026-12-29', rule: 'verb',
  topics: ['Interaction>pointer'], after: ['controls', 'follow', 'transform'],
  also: ['Device orientation', 'Accelerometer', 'Gyroscope', 'Motion sensor', 'Phone tilt', 'Lean', 'Tilt to steer', 'Marble', 'Spirit level', 'Parallax by tilt'],
  icon: '<rect x="7" y="3" width="10" height="18" rx="2" transform="rotate(-20 12 12)"/><path d="M3 18c2 2 5 3 8 3"/>',
  uses: ['a ball that rolls where a visitor tilts the phone, wired into the "steer" of Controls', 'a poster with layers that shift a little as the phone leans: parallax by hand'],
  help: 'How far a phone or a tablet leans, -1 to 1 each way: "tilt" as a Vector (x to the right, y towards you), and "x" and "y" alone. ' +
    'Wire "tilt" into the "steer" of Controls to roll a ball by tilting, or x and y into the sliders of layers for a parallax. ' +
    '"range" is the lean in degrees that gives 1, "rest" the angle a phone is held at that counts as level. On an iPhone the visitor is asked once, at the first tap. ' +
    'Where there is no sensor (a computer, the studio) the pointer stands in for it, from the middle of the canvas.',
  in: [],
  types: { tilt: 'vector', x: 'value', y: 'value' },
  params: {
    range: { v: 30, min: 5, max: 90, help: 'how many degrees of lean give 1' },
    rest: { v: 30, min: -60, max: 90, help: 'the angle forwards that a phone is held at, in degrees, that counts as level' },
    // Filled in by the runtime every picture.
    tx: { v: 0, hidden: true }, ty: { v: 0, hidden: true },
  },
  out: {
    tilt: (c) => `  return vec4f(U.${c.id}_tx, U.${c.id}_ty, 0.0, 0.0);`,
    x: (c) => `  return vec4f(U.${c.id}_tx);`,
    y: (c) => `  return vec4f(U.${c.id}_ty);`,
  },
};

// The two numbers of a Tilt, -1 to 1, from what the device says, or from the pointer (in CSS px of a pane w by h).
export function tiltOf(tilt, pointer, w, h, range, rest) {
  const c = (v) => Math.max(-1, Math.min(1, v));
  if (tilt.seen) return [c(tilt.gamma / Math.max(range, 1)), c((tilt.beta - rest) / Math.max(range, 1))];
  if (!pointer.on) return [0, 0];
  return [c((pointer.x / Math.max(w, 1)) * 2 - 1), c((pointer.y / Math.max(h, 1)) * 2 - 1)];
}
