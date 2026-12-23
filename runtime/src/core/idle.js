// bbops live — the hand of an Idle Pointer for the whole graph (graph/idlepointer.js, "drives: every node").
//
// While somebody is there the pointer is theirs. After "after" seconds without a touch the pointer that every kernel
// reads (U.pointer, U.pointerDown, the press and the release) becomes a slow wandering path that presses in strokes,
// so a Brush, an Ink Comb, an Elastic or a Drag plays by itself, as on a screen in a museum that waits for somebody.
// The first touch over the canvas gives the real pointer back at once.
//
// It goes by the time of the simulation alone (what a visitor did is the only other thing), so a render plays it the
// same every time. The path is the one of the kernels of the node (idlepointer.js): keep the two the same.

const NEVER = -1e6;
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

// spec: { key, after, fade, start, speed, reach, strokes, seed } (numbers, as the sliders stand)
export function idleHand(spec) {
  let last = null, seen = null, before = -Infinity, wasDown = false, press = NEVER, release = NEVER, pressX = NaN, pressY = NaN;
  const path = (t, w, h) => {
    const k = spec.speed * 0.6, s = t * k + spec.seed * 7.31, r = spec.reach * 0.005, e = spec.seed;
    const x = 0.5 + r * (0.82 * Math.sin(s) + 0.18 * Math.sin(s * 2.7 + 1 + e)), y = 0.5 + r * (0.78 * Math.sin(s * 1.63 + 0.6) + 0.22 * Math.cos(s * 3.1 + e));
    const vx = r * (0.82 * Math.cos(s) + 0.486 * Math.cos(s * 2.7 + 1 + e)) * k, vy = r * (1.2714 * Math.cos(s * 1.63 + 0.6) - 0.682 * Math.sin(s * 3.1 + e)) * k;
    const down = smooth(1.05 - 2.4 * spec.strokes, 1.35 - 2.4 * spec.strokes, Math.sin(s * 1.9 + e * 3));
    return { x: x * w, y: y * h, vx: vx * w, vy: vy * h, down };
  };
  // The pointer and the marks for the kernels at the time t (seconds), and how far the hand has taken over (0 to 1).
  function at(t, pointer, marks, w, h) {
    if (t < before || last === null) { // the start, or time ran back: nobody touched it yet
      last = spec.start === 'waits' ? t : NEVER; wasDown = false; press = release = NEVER; pressX = pressY = NaN;
    }
    before = t;
    const moved = seen && pointer.on && Math.hypot(pointer.x - seen[0], pointer.y - seen[1]) > 0.5;
    seen = [pointer.x, pointer.y];
    if (moved || (pointer.on && pointer.down)) last = t;
    last = Math.max(last, marks.press > NEVER / 2 ? marks.press : NEVER, marks.release > NEVER / 2 ? marks.release : NEVER);
    const idle = Math.min(Math.max((t - last - spec.after) / Math.max(spec.fade, 0.001), 0), 1);
    if (idle <= 0) { wasDown = false; return { pointer, marks, idle: 0 }; }
    const p = path(t, w, h), mix = (a, b) => a + (b - a) * idle, down = idle > 0.5 && p.down > 0.5;
    if (down && !wasDown) { press = t; pressX = p.x; pressY = p.y; }
    if (!down && wasDown) release = t;
    wasDown = down;
    return {
      pointer: { ...pointer, x: mix(pointer.x, p.x), y: mix(pointer.y, p.y), vx: mix(pointer.vx, p.vx), vy: mix(pointer.vy, p.vy), on: true, down, pressure: 0.5, tiltX: 0, tiltY: 0 },
      marks: press > marks.press || release > marks.release ? { ...marks, ...(press > marks.press ? { press, pressX, pressY } : null), release: Math.max(release, marks.release) } : marks,
      idle,
    };
  }
  return { key: spec.key, at };
}
