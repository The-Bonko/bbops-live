// bbops live studio — "Go to the node that made this" (plan/right-click-27-dec-2026.md, G): a proof, 2D only.
//
// From what the picture comes from, walk back one node at a time and read every node at that point of the picture, as
// the probe does (reader.together). A node with no field coming in made the pixel. A node with one field input passes
// the question on to it. Where more than one field comes in (Composite, Mix, a mask), the input whose value at that
// point is nearest to what the node gives decides the pixel; when none of them is near, this node made it itself.
// 3D (Render, Shade) would need a picture of object ids: there the walk stops at the node that renders.
//
//   const r = await whoMade({ editor, reader, at: [x, y] });   // { made: id, path: [{ id, title, why }] } or { why }

const NEAR = 0.02; // the most a value may differ from the output and still be the one it came from
const dist = (a, b) => { if (!a || !b) return Infinity; let d = 0; for (let i = 0; i < Math.min(a.length, b.length, 4); i++) d = Math.max(d, Math.abs(a[i] - b[i])); return d; };

// The values of some outputs at one place, from one step.
function readAt(reader, list, at) {
  return new Promise((done) => {
    const ask = { list: list.map((s) => ({ node: s.flat[0], out: s.flat[1], full: false })), at, pair: false };
    const stop = setTimeout(() => { reader.together(null); done(null); }, 4000);
    reader.together(ask, (m) => {
      if (JSON.stringify(m.at) !== JSON.stringify(at)) return;
      const items = list.map((s) => m.items.find((i) => i.node === s.flat[0] && i.out === s.flat[1]));
      if (items.some((i) => !i || (!i.missing && !i.at))) return;
      clearTimeout(stop); reader.together(null); done(items.map((i) => (i.missing ? null : i.at)));
    }, () => {});
  });
}

export async function whoMade({ editor, reader, at, most = 16 }) {
  let here = editor.pixelStart();
  if (!here) return { why: 'Nothing is shown' };
  const path = [], seen = new Set();
  for (let step = 0; step < most; step++) {
    const id = here.from[0], title = here.fromTitle;
    if (seen.has(id)) break;
    seen.add(id);
    const all = editor.fieldInputs(id), main = all.filter((s) => !/^(mask|by|drive)$/.test(s.name)), ins = main.length ? main : all; // (a mask decides how much, not what)
    if (!ins.length) { path.push({ id, title, why: 'nothing comes in: it made this' }); return { made: id, path }; }
    if (ins.length === 1) { path.push({ id, title, why: `changes what comes in by ${ins[0].name}` }); here = ins[0]; continue; }
    const v = await readAt(reader, [here, ...ins], at);
    if (!v) { path.push({ id, title, why: 'could not be read' }); return { made: id, path, why: 'could not be read' }; }
    const near = ins.map((s, i) => ({ s, d: s.type === here.type ? dist(v[0], v[i + 1]) : Infinity })).sort((a, b) => a.d - b.d), same = near[0];
    // The input it gives here, or the one it is clearly nearest to (a soft edge of a mask): at most half as far as the next.
    if (!(same.d <= NEAR || same.d < 0.5 * near[1].d)) { path.push({ id, title, why: `none of its inputs is this here (nearest ${same.d.toFixed(3)}): it made this` }); return { made: id, path }; }
    path.push({ id, title, why: `here it gives what comes in by ${same.s.name} (off by ${same.d.toFixed(3)}, the next ${near[1].d.toFixed(3)})` });
    here = same.s;
  }
  const last = path[path.length - 1];
  return { made: last?.id, path };
}
