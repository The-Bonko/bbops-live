// bbops live — Slit Strip: one line of a picture, kept every step, laid side by side into a picture of its own. Along one
// way the picture is time, along the other the line: the old slit-scan photograph (a photo-finish), where what stands
// still becomes stripes and what passes the line is drawn as it passes.
//
// It keeps a ring of lines (a grid as wide as "length" and as high as "detail"): every step one column of it is written
// with the line as the picture shows it now. So it reaches back many seconds at the full sharpness of the line, for very
// little memory (length * detail * 8 bytes: 960 lines of 2048 are 16 MB), where a Time Field keeps whole pictures.
// A Time Volume with "show" at shell keeps the four edges of its picture the same way (stripRead is shared).

const DETAIL = { low: 512, medium: 1024, high: 2048 };

export const stripSize = (c) => ({ n: +c.choice('length'), l: DETAIL[c.choice('detail')] });

// Kernel text of a function (p: vec2f, c0: i32, c1: i32, row0: i32, rows: i32) -> vec4f: a place of a ring of lines in the
// grid "g" (its Raw), between column c0 (p.x = 0) and c1 (p.x = 1), at p.y (0 to 1) along the line that lies in the rows
// row0 to row0 + rows. Mixed straight along the line and between the two columns.
export const stripRead = (c, g, name = 'strip') => c.fn(name, 'vec4f', () => `  let y: f32 = clamp(p.y * f32(rows) - 0.5, 0.0, f32(rows - 1));
  let y0: i32 = i32(floor(y));
  let fy: f32 = y - f32(y0);
  let y1: i32 = min(y0 + 1, rows - 1);
  let a: vec4f = mix(${g}Raw(vec2i(c0, row0 + y0)), ${g}Raw(vec2i(c0, row0 + y1)), fy);
  let b: vec4f = mix(${g}Raw(vec2i(c1, row0 + y0)), ${g}Raw(vec2i(c1, row0 + y1)), fy);
  return mix(a, b, p.x);`, ', c0: i32, c1: i32, row0: i32, rows: i32');

export const slitStrip = {
  group: 'Filter', title: 'Slit Strip', also: ['Slit-scan', 'Slitscan', 'Photo finish', 'Strip photography', 'Line scan', 'Scanline', 'Time strip', 'Edge history', 'Finish line', 'Slit scan'],
  topics: ['Stylize>timefield'], after: ['blend', 'transform', 'filmfinish'],
  icon: '<path d="M12 3v18"/><path d="M3 6h5M3 10h5M3 14h5M3 18h5"/><path d="M16 5c2 3 2 11 0 14M19 5c2 3 2 11 0 14"/>',
  help: 'Keeps one line of the picture every step and lays the lines side by side: along one way the picture is time, along the other the line. ' +
    'What stands still becomes stripes, and what passes the line is drawn as it passes, stretched or squeezed by its speed: a dancer, a face that turns, a train. ' +
    'It reaches back many seconds at the full sharpness of the line, for little memory. "scroll" moves the picture on, the newest line at one side; "wipe" writes the lines in place, like a scanner.',
  uses: ['the old slit-scan photograph: a dancer or a turning face stretched along time', 'a photo-finish of whatever crosses a line of a camera or a film', 'a band of time that runs behind a title'],
  in: [{ name: 'source', type: 'color', help: 'the picture whose line is kept: a camera, a film, a moving Text' }],
  types: { out: 'color' },
  params: {
    slit: { v: 'vertical', choice: ['vertical', 'horizontal'], help: 'the way the line runs through the picture: vertical gives time from left to right, horizontal from top to bottom' },
    at: { v: 0.5, min: 0, max: 1, help: 'where the line lies, from the left (or top) edge, 0, to the right (or bottom) edge, 1. Wire a Pointer or an LFO in to let it walk' },
    show: { v: 'scroll', choice: ['scroll', 'wipe'], help: 'scroll: the picture moves on and the newest line is always at one side. wipe: every line stays where it was written, and the writing runs across and starts again' },
    newest: { v: 'end', choice: ['end', 'start'], help: 'end: the newest line at the right (or the bottom), start: at the left (or the top)' },
    length: { tab: 'Memory', v: '480', choice: ['120', '240', '480', '960'], help: 'how many lines it keeps: they fill the picture from one side to the other' },
    every: { tab: 'Memory', v: '1', choice: ['1', '2', '3', '4'], help: 'a line is kept every so many steps of 1/60 s: higher reaches further back, slower' },
    detail: { tab: 'Memory', v: 'medium', choice: Object.keys(DETAIL), help: 'how many pixels a line keeps: low 512, medium 1024, high 2048' },
  },
  state: {
    prec: 'f16', size: (c) => { const s = stripSize(c); return [s.n, s.l]; },
    step: (c) => {
      const s = stripSize(c), every = +c.choice('every'), v = c.choice('slit') === 'vertical';
      const along = `(f32(c.y) + 0.5) / ${s.l}.0`, at = `clamp(${c.u('at')}, 0.0, 1.0)`;
      const q = v ? `vec2f(clamp(${at} * U.grid.x, 0.5, U.grid.x - 0.5), ${along} * U.grid.y)` : `vec2f(${along} * U.grid.x, clamp(${at} * U.grid.y, 0.5, U.grid.y - 0.5))`;
      return `  let slot: i32 = i32(floor(U.frame / ${every}.0)) % ${s.n};
  if (U.frame > 0.5 && c.x != slot) { return ${c.grid}Raw(c); }
  return ${c.in('source', q)};`;
    },
  },
  out: {
    out: (c) => {
      const s = stripSize(c), every = +c.choice('every'), v = c.choice('slit') === 'vertical', read = stripRead(c, c.grid);
      const flip = c.choice('newest') === 'start';
      const u = v ? 'uv.x' : 'uv.y', a = v ? 'uv.y' : 'uv.x';
      const head = c.choice('show') === 'wipe'
        // (the columns stay where they were written; the newest one is the column of "now")
        ? `  let x: f32 = clamp((${flip ? `1.0 - ${u}` : u}) * ${s.n}.0 - 0.5, 0.0, ${s.n - 1}.0);
  let c0: i32 = i32(floor(x));
  let c1: i32 = min(c0 + 1, ${s.n - 1});
  let f: f32 = x - f32(c0);
  if (f32(c0) > f32(now) + 0.5) { return vec4f(0.0); }`
        : `  let back: f32 = (${flip ? u : `1.0 - ${u}`}) * ${s.n - 1}.0;
  if (back > f32(min(${s.n - 1}, now)) + 0.5) { return vec4f(0.0); }
  let s0: i32 = i32(floor(back));
  let f: f32 = back - f32(s0);
  let c0: i32 = ((now - s0) % ${s.n} + ${s.n}) % ${s.n};
  let c1: i32 = ((now - s0 - 1) % ${s.n} + ${s.n}) % ${s.n};`;
      return `  let uv: vec2f = clamp(p / U.grid, vec2f(0.0), vec2f(1.0));
  let now: i32 = i32(floor(U.frame / ${every}.0));
${head}
  return ${read}(vec2f(f, ${a}), c0, c1, 0, ${s.l});`;
    },
  },
};
