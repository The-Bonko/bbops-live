// bbops live — surfaces on a wire of their own.
//
// A wire of the type "surface" carries what a light needs to know of something that has depth: its colour, depth,
// normal, thickness and relief, and its look (gloss, rough, fresnel, clear, refraction, reach). Like a camera and a light it
// holds nothing while the graph runs: before compiling, this file follows every wire into a Shade back to where the
// surface is made and wires its parts into hidden inputs of that Shade, s0color, s0depth ... s3thru. So there is no
// new storage, every slider stays live, and a Shade knows how many surfaces it has while its kernel is written.
//
//   Volume Surface  gives its color, depth and normal, without a look
//   Render Points   gives its picture, depth, normal and thickness, without a look: it takes that of the Shade
//   Render Sheet    the same, without a thickness
//   Render Lines    only says that it is there: its lines are lit where they are drawn (lineslight.js)
//   Surface         makes one out of plain fields, or gives a surface that comes in another look (its "parts")
//   Fluid Surface   has a Surface inside
//
// The haze of a surface blurs what is behind it, and only the Shade knows what that is. So the Shade gives that as a
// picture of its own (its parts "rest" and "wide"), which comes back through a hidden Blur into its input "back".
//
// A Map (map.js) reads a surface as well: its depth and normal go into hidden inputs of that Map, so a texture lies on it,
// and of a Volume Surface also where that is in the space of its shape (its parts "own" and "ownnormal").
//
// Surface Masks (surfacemasks.js) gets the volume behind the surface, the place that is seen and which way it faces.
//
// A Shade whose glass lets light through its shadow ("glassShadow") has to know which shapes of its world are glass:
// those a clear surface was made of. So the volume behind the depth of every surface comes along too, as s0solid ... s3solid,
// or "solid" for what is wired into the Shade itself.
//
// This runs before the cameras are worked out (camerarig.js), so a Shade finds the Camera of its surfaces by itself
// and only what somebody asks for is drawn.

import { NODES } from './nodes.js';
import { HAZE_MOST, SURFACE_SLOTS } from './shade.js';
import { PORT } from './types.js';

const FIELDS = { color: 'out', depth: 'depth', normal: 'normal', thick: 'thickness' }; // of a Render Points
const SOLID = { color: 'color', depth: 'depth', normal: 'normal' }; // of a Volume Surface
const PORTS = { color: 'source', depth: 'depth', normal: 'normal', thick: 'thickness', relief: 'reliefMap' }; // of a Surface

// library: describe(); inferTypes: of types.js.
// clear: leave the haze out of a Shade with as many surfaces as it can hold (compileGraph asks for that when they read too many textures with it).
export function resolveSurfaces(graph, library, inferTypes, clear = false) {
  graph = shown(graph, library, inferTypes);
  graph = withSolid(graph);
  const nodes = graph?.nodes || {};
  const readers = Object.keys(nodes).filter((id) => nodes[id].type === 'shade' && (graph.wires || []).some((w) => w.to[0] === id && SURFACE_SLOTS.includes(w.to[1])));
  const maps = Object.keys(nodes).filter((id) => nodes[id].type === 'map');
  const masks = Object.keys(nodes).filter((id) => nodes[id].type === 'surfacemasks');
  if (!readers.length && !maps.length && !masks.length) return graph;
  const into = (id, input) => graph.wires.find((w) => w.to[0] === id && w.to[1] === input)?.from;

  const says = (id, k) => nodes[id]?.params?.[k] !== undefined || !!nodes[id]?.keys?.[k]?.length || !!into(id, PORT + k);

  // What a surface is made of: { color, depth, normal, thick, look, thru }, each [node, output], or null.
  // (smooth: for a Shade with "edges" on smooth; a Surface with a depth of its own has another outline)
  let smooth = false;
  const below = new Map(); // the wires of a look that lies under another one ("lookMap")
  const follow = (from, seen = new Set()) => {
    const id = from?.[0], n = nodes[id];
    if (!n || seen.has(id)) return null;
    seen.add(id);
    if (n.type === 'null') return follow(into(id, 'source'), seen); // the ports of a subnet are Nulls by now
    // (a Volume Surface on grid "picture" also says how near its rays passed a thing, for the smooth edges of a Shade: "edge")
    if (n.type === 'renderpoints' || n.type === 'volumesurface') return n.bypass ? null : { ...Object.fromEntries(Object.entries(n.type === 'volumesurface' ? SOLID : FIELDS).map(([k, out]) => [k, [id, out]])), ...(n.type === 'volumesurface' && looked(graph, id) ? { vlook: [id, 'vlook'] } : null), ...(n.type === 'volumesurface' && n.params?.grid === 'picture' && smooth ? { edge: [id, 'edge'] } : null) };
    if (n.type === 'rendersheet') return n.bypass ? null : { color: [id, 'out'], depth: [id, 'depth'], normal: [id, 'normal'] };
    if (n.type === 'rendermesh') return n.bypass ? null : { color: [id, 'plain'], depth: [id, 'depth'], normal: [id, 'normal'], look: [id, 'look'], metal: [id, 'metal'], ...(n.params?.emission === 'off' ? null : { glow: [id, 'glow'] }) }; // (mesh.js: its material, pixel by pixel, and the light it gives of itself)
    if (n.type === 'renderlines') return n.bypass ? null : { color: [id, 'out'], lines: [id, 'out'] }; // (lineslight.js draws them in the light of the Shade)
    if (n.type !== 'surface') return null;
    const base = into(id, 'surface') && follow(into(id, 'surface'), seen);
    if (n.bypass) return base;
    const own = Object.fromEntries(Object.entries(PORTS).filter(([, port]) => into(id, port)).map(([k]) => [k, [id, k]]));
    // (a relief belongs to the shape: the next Surface keeps it, unless it has one itself)
    // A Surface only says how much of a metal it is once the graph speaks of that, so others keep the kernels they had.
    const { metal: _, film: _f, vlook: _v, ...under } = base || {}; // (a look of its own takes the place of the whole look below it)
    if (own.depth) delete under.edge;
    // With a "lookMap" its look lies over the one below, as far as that mask says: the look below goes into the node itself.
    const over = base?.look && into(id, 'lookMap') ? base : null;
    if (over) for (const part of ['look', 'thru', 'metal', 'film']) if (over[part]) below.set(`${id}.under${part}`, { from: over[part], to: [id, `under${part}`] });
    const has = (part) => says(id, part) || !!over?.[part];
    return base || Object.keys(own).length ? { ...under, ...own, look: [id, 'look'], thru: [id, 'thru'], ...(has('metal') ? { metal: [id, 'metal'] } : null), ...(has('film') ? { film: [id, 'film'] } : null) } : null;
  };

  // Does this node say something about its haze? Then what is behind its surface goes through a Blur.
  const hazy = (id) => says(id, 'haze');
  const more = {};
  let wires = [...graph.wires];
  for (const id of readers) {
    smooth = (nodes[id].params?.edges ?? NODES.shade.params.edges.v) === 'smooth';
    const list = SURFACE_SLOTS.map((slot) => follow(into(id, slot))).filter(Boolean);
    smooth = false;
    // Wires that lead to no surface stay as they are: the Shade sees them and gives an empty picture.
    if (!list.length && !['source', 'depth', 'normal'].some((port) => into(id, port))) continue;
    wires = wires.filter((w) => !(w.to[0] === id && SURFACE_SLOTS.includes(w.to[1])));
    // Bypassed it passes on its first input, so without a "source" that is the colour of the first surface.
    if (nodes[id].bypass) { if (!into(id, 'source') && list[0]?.color) wires.push({ from: list[0].color, to: [id, 'source'] }); continue; }
    list.forEach((s, k) => { for (const [part, from] of Object.entries(s)) wires.push({ from, to: [id, `s${k}${part}`] }); });
    if (seesThrough(graph, id)) list.forEach((s, k) => { const from = solidOf(graph, id, s.depth, s.look?.[0] || id); if (from) wires.push({ from, to: [id, `s${k}solid`] }); });
    // "rays see" on surface (rays.js): a ray that meets the shape of a surface with a Surface shows it in the look of that
    // Surface. So the volume behind the surface comes along (as for glass), its colour where a Map lays it on, and the Maps
    // and Surfaces in front of it are told to answer at the place a ray met (map.js, RAY_HIT). A flag says that a Map lays
    // it on the shape itself, so the place in its space is worked out (s<k>rayown).
    if (raysSee(graph, id)) list.forEach((s, k) => {
      const look = s.look?.[0];
      if (nodes[look]?.type !== 'surface') return;
      const from = solidOf(graph, id, s.depth, null);
      if (!from) return;
      if (!wires.some((w) => w.to[0] === id && w.to[1] === `s${k}solid`)) wires.push({ from, to: [id, `s${k}solid`] });
      const source = s.color && nodes[s.color[0]]?.type === 'surface' ? into(s.color[0], 'source') : null;
      if (source && mapped(graph, source[0])) wires.push({ from: s.color, to: [id, `s${k}raycolor`] });
      // A normal map (a Map "as" normal map into "normal" of a Surface) is asked at that place too: a normal in the world there.
      const bump = s.normal && nodes[s.normal[0]]?.type === 'surface' ? into(s.normal[0], 'normal') : null;
      if (bump && nodes[bump[0]]?.type === 'map' && !nodes[bump[0]].bypass && nodes[bump[0]].params?.as === 'normal map') wires.push({ from: s.normal, to: [id, `s${k}raynormal`] });
      const up = upstream(graph, look), vs = s.depth?.[0];
      for (const m of up) if (['map', 'surface'].includes(nodes[m]?.type) && !nodes[m].bypass) more[m] = { ...(more[m] || nodes[m]), params: { ...(more[m] || nodes[m]).params, inRays: 'on' } };
      if (nodes[vs]?.type === 'volumesurface' && [...up].some((m) => nodes[m]?.type === 'map' && !nodes[m].bypass && nodes[m].params?.attach !== 'world')) wires.push({ from: [vs, 'own'], to: [id, `s${k}rayown`] });
    });
    const many = list.length + (['source', 'depth', 'normal'].some((port) => into(id, port)) ? 1 : 0);
    if (!list.some((s) => hazy(s.thru ? s.thru[0] : id)) || (many < 2 && !into(id, 'behind'))) continue;
    // Then what is behind stays sharp, and the Shade and every surface that asked for haze say so.
    if (clear && list.length >= SURFACE_SLOTS.length) { more[id] = { ...nodes[id], sharp: [id, ...new Set(list.map((s) => s.thru?.[0]).filter((k) => k && hazy(k)))] }; continue; }
    const blur = `${id}_haze`;
    more[blur] = { type: 'blur', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id, params: { grid: 'fine', radius: HAZE_MOST } };
    wires.push({ from: [id, 'rest'], to: [blur, 'source'] }, { from: [id, 'wide'], to: [blur, 'drive'] }, { from: [blur, 'out'], to: [id, 'back'] });
  }
  // A Map takes the depth and normal of the surface its texture lies on.
  for (const id of maps) if (!nodes[id].bypass) {
    const s = follow(into(id, 'surface'));
    if (!s) continue;
    wires = wires.filter((w) => !(w.to[0] === id && w.to[1] === 'surface'));
    for (const part of ['depth', 'normal']) if (s[part]) wires.push({ from: s[part], to: [id, part] });
    // On a shape: where the surface is in the space of that shape, as long as the surface is that of a Volume Surface.
    const vs = s.depth?.[0];
    if (nodes[id].params?.attach === 'world' || nodes[vs]?.type !== 'volumesurface') continue;
    for (const part of ['own', 'ownnormal', ...(joined(graph, vs) ? ['ownb', 'ownbnormal'] : [])]) wires.push({ from: [vs, part], to: [id, part] });
  }
  // Surface Masks look around in the volume itself, from the place that is seen, and are as fine as that surface.
  for (const id of masks) if (!nodes[id].bypass) {
    const vs = follow(into(id, 'surface'))?.depth?.[0];
    wires = wires.filter((w) => !(w.to[0] === id && w.to[1] === 'surface'));
    if (nodes[vs]?.type !== 'volumesurface' || !into(vs, 'volume')) continue;
    for (const part of ['hit', 'facing', ...(nodes[id].params?.attach === 'object' ? ['ownnormal'] : [])]) wires.push({ from: [vs, part], to: [id, part] });
    wires.push({ from: into(vs, 'volume'), to: [id, 'volume'] });
    const grid = nodes[vs].params?.grid;
    more[id] = { ...nodes[id], params: { ...nodes[id].params, grid: grid === 'picture' ? 'fine' : grid || 'full' } };
  }
  // Colours that come from a Map (or from Surface Masks) cover as much as the surface does: a Ramp behind the Map, say, would fill the whole canvas.
  if (maps.length || masks.length) for (const id of Object.keys(nodes)) {
    const type = nodes[id].type, source = into(id, 'source');
    if (nodes[id].bypass || (type !== 'surface' && type !== 'shade') || !source || !mapped(graph, source[0])) continue;
    const under = type === 'surface' && into(id, 'surface') ? follow(into(id, 'surface'))?.color : null;
    const cover = under ? (nodes[under[0]].type === 'volumesurface' ? [under[0], 'mask'] : under) : into(id, 'normal');
    if (!cover) continue;
    if (type === 'surface') { wires.push({ from: cover, to: [id, 'cover'] }); continue; }
    const by = `${id}_cover`; // a Surface of the moment does it for a Shade
    more[by] = { type: 'surface', x: nodes[id].x || 0, y: nodes[id].y || 0, owner: id };
    wires = wires.filter((w) => !(w.to[0] === id && w.to[1] === 'source'));
    wires.push({ from: source, to: [by, 'source'] }, { from: cover, to: [by, 'cover'] }, { from: [by, 'color'], to: [id, 'source'] });
  }
  return { ...graph, nodes: { ...nodes, ...more }, wires: below.size ? [...wires, ...below.values()] : wires };
}

// Is there a rounded join (Volume Combine "smooth") in the volume this node looks at? Then the textures of two shapes flow
// into each other there.
function joined(graph, id) {
  const seen = new Set(), at = [id];
  while (at.length) {
    const k = at.pop(), n = graph.nodes[k];
    if (seen.has(k) || !n) continue;
    seen.add(k);
    if (n.type === 'volumecombine' && !n.bypass && n.params?.mode === 'smooth') return true;
    for (const w of graph.wires || []) if (w.to[0] === k && w.to[1] !== 'camera') at.push(w.from[0]);
  }
  return false;
}

// Has a shape in the volume this node looks at a material of its own ("material", volume.js)? Then its row "look" is read.
function looked(graph, id) {
  const seen = new Set(), at = [id];
  while (at.length) {
    const k = at.pop(), n = graph.nodes[k];
    if (seen.has(k) || !n) continue;
    seen.add(k);
    if (!n.bypass && NODES[n.type]?.volume?.look && (NODES[n.type].looked ? NODES[n.type].looked(n) : n.params?.material !== undefined && n.params.material !== 'none')) return true;
    for (const w of graph.wires || []) if (w.to[0] === k && w.to[1] !== 'camera') at.push(w.from[0]);
  }
  return false;
}

// Is there a Map in front of this node, or is it one? (A bypassed one counts, so only the pattern changes and not the edge.)
function mapped(graph, id) {
  const seen = new Set(), at = [id];
  while (at.length) {
    const k = at.pop();
    if (seen.has(k)) continue;
    seen.add(k);
    if (['map', 'surfacemasks'].includes(graph.nodes[k]?.type)) return true;
    for (const w of graph.wires || []) if (w.to[0] === k) at.push(w.from[0]);
  }
  return false;
}

// Does this Shade show the look of the Surfaces in what its rays meet ("rays see" on surface), and has it a world?
const raysSee = (graph, id) => { const n = graph.nodes[id]; return !n.bypass && n.params?.rayLook === 'surface' && !!wireInto(graph, id, 'world'); };
// Every node in front of this one, along any of its inputs but a camera.
function upstream(graph, id) {
  const seen = new Set(), at = [id];
  while (at.length) {
    const k = at.pop();
    if (seen.has(k) || !graph.nodes[k]) continue;
    seen.add(k);
    for (const w of graph.wires || []) if (w.to[0] === k && w.to[1] !== 'camera') at.push(w.from[0]);
  }
  return seen;
}

// Does this Shade speak of the shadow of glass, and has it a world to cast one?
const wireInto = (graph, id, input) => (graph.wires || []).find((w) => w.to[0] === id && w.to[1] === input)?.from;
const seesThrough = (graph, id) => { const n = graph.nodes[id]; return !n.bypass && (n.params?.glassShadow !== undefined || !!n.keys?.glassShadow?.length) && !!wireInto(graph, id, 'world'); };
// The volume a depth was made of, when that is part of the world of Shade "id"; or null. look: the node that says how
// clear it is: with a map for that nobody knows how clear it is where a ray goes through, so then it stays solid.
function solidOf(graph, id, from, look) {
  if (wireInto(graph, look, 'clearMap')) return null;
  for (let many = 0; from && graph.nodes[from[0]] && many < 100; many++) {
    const at = from[0], { type, bypass } = graph.nodes[at];
    if (type === 'volumesurface' && !bypass) { from = wireInto(graph, at, 'volume'); break; }
    // (a Render Mesh of a Mesh In whose rays meet its triangles: a ray that meets them shows this surface, meshin.js)
    if (type === 'rendermesh' && !bypass) {
      let m = wireInto(graph, at, 'mesh');
      for (let k = 0; m && graph.nodes[m[0]]?.type === 'null' && k < 100; k++) m = wireInto(graph, m[0], 'source');
      const mi = m && graph.nodes[m[0]];
      if (!look && mi?.type === 'meshin' && !mi.bypass && mi.params?.rays === 'triangles') { from = [m[0], 'out']; break; }
      return null;
    }
    if (type !== 'null' && type !== 'surface') return null;
    from = wireInto(graph, at, type === 'null' ? 'source' : 'depth');
  }
  // (through Nulls, the ports of subnets, to the node that makes it)
  const maker = (f) => { for (let many = 0; f && graph.nodes[f[0]]?.type === 'null' && many < 100; many++) f = wireInto(graph, f[0], 'source'); return f; };
  from = maker(from);
  if (!from) return null;
  const seen = new Set(), inside = (f) => {
    f = maker(f);
    if (!f || seen.has(f[0])) return false;
    seen.add(f[0]);
    if (f[0] === from[0] && f[1] === from[1]) return true;
    return (NODES[graph.nodes[f[0]]?.type]?.in || []).some((i) => i.type === 'volume' && inside(wireInto(graph, f[0], i.name)));
  };
  return inside(wireInto(graph, id, 'world')) ? from : null;
}
function withSolid(graph) {
  const more = Object.keys(graph?.nodes || {}).filter((id) => graph.nodes[id].type === 'shade' && seesThrough(graph, id))
    .map((id) => ({ from: solidOf(graph, id, wireInto(graph, id, 'depth'), id), to: [id, 'solid'] })).filter((w) => w.from);
  return more.length ? { ...graph, wires: [...graph.wires, ...more] } : graph;
}

// Displaying a surface: it is no picture, so a Shade of the moment lights it, as a Render Points does for points.
function shown(graph, library, inferTypes) {
  const id = graph?.view, d = NODES[graph?.nodes?.[id]?.type];
  if (!d || d.sink) return graph;
  const outs = Object.keys(d.out || {}), out = outs.includes(graph.viewOut) ? graph.viewOut : outs[0];
  if (!out || inferTypes(graph, library).out(id, out).type !== 'surface') return graph;
  return { ...graph, nodes: { ...graph.nodes, preview0: { type: 'shade', x: 0, y: 0 } }, wires: [...(graph.wires || []), { from: [id, out], to: ['preview0', 'surface'] }], view: 'preview0', viewOut: undefined };
}
