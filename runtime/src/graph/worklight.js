// bbops live — Work Light: a cheap light to shape a Model in, in the workspace of the studio
// (plan/scribble-figure-29-dec-2026.md, J).
//
// The studio puts it in front of the Output only in the copy of the graph it sends to the page while the workspace of a
// Model is open (studio/studio.js, viewed), as it does with Model Focus: a graph never holds one, so every graph keeps its
// kernels. While "on" is 1 the picture is one soft studio lamp from above the eye, a sky from above and the ground from
// below (behind the shapes: nothing, as the Shade gives, so the ground of the scene stays), a little ambient occlusion from the places seen around each pixel (the surface itself reads no shape again: a
// light that asked the whole Model four times more was a minute to build on WebGL2), the colour of the shapes and a
// simple gloss: no shadows, mirrors, glass or bounced light. And everything that only the real light needs (the Shade and
// its memory of light) sleeps: its passes are left out of the run ("sleeps", compile.js), so a picture costs the surface
// and this. With "on" 0 it passes the real picture on. The page says when (index.js, work): on while a hand changes
// something and a moment after, then the real light settles as it always did.

export const workLight = {
  hidden: true, group: 'Utility', title: 'Work Light',
  help: 'A quick light to shape a Model in, for the workspace of the studio: put in by the studio while you shape a Model, never saved.',
  in: [{ name: 'source', type: 'color', help: 'the real picture (the Shade): passed on while "on" is 0, asleep while it is 1' },
    { name: 'color', type: 'color', help: 'the colour of the shape seen at every pixel (the output "color" of a Volume Surface)' },
    { name: 'normal', type: 'color', help: 'which way the surface faces the eye (the output "normal" of a Volume Surface)' },
    { name: 'hit', type: 'color', help: 'the place in the world that is seen at every pixel (the part "hit" of a Volume Surface); w 0: nothing' },
    { name: 'facing', type: 'color', help: 'which way the surface faces in the world (the part "facing" of a Volume Surface)' }],
  sleeps: 'source', // (what only "source" needs sleeps while "on" is 1: compile.js)
  params: {
    on: { v: 0, min: 0, max: 1, help: '1: the work light, and the real light asleep; 0: the real picture' },
    sky: { v: [0.95, 0.93, 0.97], help: 'the colour of the sky behind the shapes and of the light from above' },
    gloss: { v: 0.25, min: 0, max: 1, help: 'how much the lamp shines on the surface' },
    soft: { v: 1, min: 0, max: 4, help: 'how wide the edge of a shape is smoothed, in cells of the canvas: the size of a cell of the surface (2 for a surface at half the grid), 0 for none' },
  },
  out: {
    out: (c) => {
      const src = c.wired('source') ? c.in('source') : 'vec4f(0.0)';
      if (!c.wired('color') || !c.wired('normal')) return `  return ${src};`;
      const ao = c.wired('hit') && c.wired('facing');
      return `  if (${c.u('on')} < 0.5) { return ${src}; }
  let sky: vec3f = ${c.u('sky')}.rgb;
  let base: vec4f = ${c.in('color')};
  let nv: vec4f = ${c.in('normal')};
  let cover: f32 = clamp(nv.w, 0.0, 1.0);
  // (where nothing is: nothing, as the Shade gives, so the ground of the scene and what lies behind stay as they are)
  if (cover <= 0.0) { return vec4f(0.0); }
  // (a cheap smooth edge: how much of a cell of the surface around the pixel is covered, from four places; only inward, so
  // nothing is drawn where the surface saw nothing)
  let e: f32 = ${c.u('soft')} * 0.5;
  let around: f32 = 0.25 * (clamp(${c.in('normal', 'p + vec2f(e, e)')}.w, 0.0, 1.0) + clamp(${c.in('normal', 'p + vec2f(-e, e)')}.w, 0.0, 1.0) + clamp(${c.in('normal', 'p + vec2f(e, -e)')}.w, 0.0, 1.0) + clamp(${c.in('normal', 'p + vec2f(-e, -e)')}.w, 0.0, 1.0));
  let edge: f32 = cover * clamp(around * 1.4, 0.25, 1.0);
  let n: vec3f = normalize(nv.xyz / max(nv.w, 0.0001));
  let albedo: vec3f = pow(max(base.rgb / max(base.w, 0.0001), vec3f(0.0)), vec3f(2.2));
  let lamp: vec3f = normalize(vec3f(-0.4575, -0.5490, 0.7000));
  let wrap: f32 = clamp((dot(n, lamp) + 0.25) / 1.25, 0.0, 1.0);
  let up: f32 = 0.5 - 0.5 * n.y;
  var occ: f32 = 1.0;
${ao ? `  let hit: vec4f = ${c.in('hit')};
  if (hit.w > 0.5) {
    // (from the places seen beside this one, on two rings of eight: what stands in front of the surface shuts it)
    let f: vec3f = normalize(${c.in('facing')}.xyz);
    let side: vec4f = ${c.in('hit', 'p + vec2f(2.0, 0.0) / U.cell')};
    let apart: f32 = select(1.0, length(side.xyz - hit.xyz) * 0.5, side.w > 0.5);
    var shut: f32 = 0.0;
${[[6, 0], [0, 6], [-6, 0], [0, -6], [4, 4], [-4, 4], [4, -4], [-4, -4], [18, 0], [0, 18], [-18, 0], [0, -18], [13, 13], [-13, 13], [13, -13], [-13, -13]].map(([x, y], i) => `    { let q: vec4f = ${c.in('hit', `p + vec2f(${x.toFixed(1)}, ${y.toFixed(1)}) / U.cell`)}; let v: vec3f = q.xyz - hit.xyz; let d: f32 = length(v);
      if (q.w > 0.5 && d > 0.0001) { shut = shut + max(dot(f, v / d) - 0.15, 0.0) * clamp(1.0 - d / (apart * ${i < 8 ? '24.0' : '60.0'}), 0.0, 1.0); } }`).join('\n')}
    occ = clamp(1.0 - shut / 10.0, 0.3, 1.0);
  }
` : ''}  let skyLin: vec3f = pow(sky, vec3f(2.2));
  let ambient: vec3f = mix(skyLin * 0.18, skyLin * 0.55, up) * occ;
  let mid: vec3f = normalize(lamp + vec3f(0.0, 0.0, 1.0));
  let shine: f32 = ${c.u('gloss')} * pow(max(dot(n, mid), 0.0), 40.0) * 1.5;
  let lit: vec3f = albedo * (ambient + vec3f(1.0, 0.98, 0.95) * wrap * 0.95) + vec3f(shine) * occ;
  let shown: vec3f = pow(lit / (lit + vec3f(0.6)) * 1.6, vec3f(1.0 / 2.2));
  return vec4f(clamp(shown, vec3f(0.0), vec3f(1.0)) * edge, edge);`;
    },
  },
};

// The passes that only the real light runs (asleep while "on" is 1): in the studio the backend builds those behind the
// first pictures instead of before them, and the page holds the work light on until they are there (index.js, work).
// Opening the workspace of a large Model under WebGL2 showed nothing for some 40 s, the time the Direct3D compiler of
// Windows takes over the Shade. A pass that is asked for before it is built is built at that moment, so the pictures are
// the same.
export function workRest(feature, opt) {
  try {
    const key = feature.work?.key;
    if (!key) return null;
    const used = (on) => { const o = Object.create(opt); o[key] = on; return new Set([0, 1].flatMap((steps) => feature.plan({ steps, present: true, o })).map((it) => it.pass).filter(Boolean)); };
    // (every pass the work light does not run: also those the real light runs only now and then, as the mean of a still
    // picture, which a plan of a step or two does not show)
    const light = used(1), rest = new Set(Object.keys(feature.passes || {}).filter((p) => !light.has(p) && !feature.passes[p].extra));
    return rest.size ? rest : null;
  } catch { return null; }
}
