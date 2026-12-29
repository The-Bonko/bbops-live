// bbops live — Model Focus: the picture outside the Model you shape is dimmed, in the workspace of the studio.
//
// The studio puts it in front of the Output only in the copy of the graph that it sends to the page while the workspace
// of a Model is open (studio/studio.js, viewed): a graph never holds one, so every graph keeps its kernels. It reads
// the place that a Volume Surface sees there (its part "hit", as Surface Masks does) and asks the volume of the Model
// how far that place is from it: on the Model the picture stays, elsewhere (also where nothing is) it gets "dim".
// One look into the volume per pixel; no pass of its own.

export const modelFocus = {
  hidden: true, group: 'Utility', title: 'Model Focus',
  help: 'Dims what does not belong to a Model, for the workspace of the studio: put in by the studio while you shape a Model, never saved.',
  in: [{ name: 'source', type: 'color', help: 'the picture' },
    { name: 'volume', type: 'volume', help: 'the Model, whose surface stays bright' },
    { name: 'hit', type: 'color', help: 'the place in the world that is seen at every pixel (the part "hit" of a Volume Surface); w 0: nothing' }],
  params: {
    dim: { v: 0.2, min: 0, max: 1, help: 'how bright what is not the Model stays: 0.2 is a fifth' },
    near: { v: 2, min: 0, max: 50, px: true, help: 'how near a place has to be to the surface of the Model to count as the Model, in pixels' },
  },
  out: {
    out: (c) => {
      const src = c.wired('source') ? c.in('source') : 'vec4f(0.0)';
      if (!c.wired('volume') || !c.wired('hit')) return `  return ${src};`;
      return `  let src: vec4f = ${src};
  let hit: vec4f = ${c.in('hit')};
  var keep: f32 = clamp(${c.u('dim')}, 0.0, 1.0);
  if (hit.w > 0.5) {
    let near: f32 = max(${c.u('near')}, 0.01);
    let gap: f32 = ${c.vol('volume')}(hit.xyz).x;
    keep = mix(1.0, keep, smoothstep(near, near * 3.0, gap));
  }
  return vec4f(src.rgb * keep, src.a);`;
    },
  },
};
