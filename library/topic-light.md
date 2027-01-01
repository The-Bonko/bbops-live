# Light

## Recipes (small graphs to begin from)
- "Bevel": The distance inside the letters (Mono to SDF) becomes a height that rises over "from low" pixels from the edge (Remap), and the Light Cast lights it …
- "Text that glows": The letters are lime on a deep blue (Blend, by the shape of the text), and only what is brighter than "threshold" of the Glow shines out: the …
- "Fireflies": Six points wander over the canvas (Point Noise, "along" on "flat" so they stay at their height), and the Light hangs a lamp at each of them: …
- "Sparks that light a word": A hundred and sixty sparks drift around solid letters, and every one of them is a small lamp: a Light Gather adds their light up in a box of cells …
- "Dry mud": The pieces between the cracks get a height: a Blur makes the cracks soft and a Remap turns them over, so a crack is low and a piece is high with a …
- "Sparks in smoke": A cloud with no lamp at all: the sparks that drift through it are its light.
- "Something that follows the mouse": The place of the Pointer is the place of the Shape, and a Glow lies around it.
- "Moves to the music": The bass the microphone hears makes the Shape grow.
- "Outlines": Only the edges of a shape or a text, with a little glow.
- "Paint with the mouse": A Brush with nothing wired in follows the mouse or a finger.
- "Ice that grows over a logo": Growth starts in the letters and goes out from there.
- "A button that reacts": The Button knows when the Pointer is on the Shape; the Time Filter turns that into a glide, and the glow comes up.
- "A key that lights it up": As long as the space bar is down the glow comes up.

## Nodes (inputs -> outputs)
- light: As Light (source, mask -> out color). Draws the input as light: every channel saturates softly by itself and adds to a dark page.
- heighttonormal: Height to Normal (height -> out color, edges mono, cavities mono). Turns a height into a normal: which way every place of a relief faces.
- lightsrc: Light (lights, points, pos, gobo -> light light). A lamp.
- lightcast: Light Cast (source, height, normal, light, gloss, glow, mask -> out color, light color, shadow mono). Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes, the shadows …
- shade: Shade (source, surface, surface2, surface3, surface4, depth, normal, behind, around, world, glow, smoke, thickness, roughMap, clearMap, reliefMap, camera, light, mask -> out color, depth mono, albedo color, emission color, position color, diffuse color, specular color, shadow color). Lights what has depth.
- lightgather: Light Gather (points -> out volume). Makes every point a small lamp, for as many points as you like: sparks, embers, fireflies, the letters of a neon word.
- panorama: Panorama (source, camera -> out color). Shows a panorama through a Camera: the surroundings as a backdrop.
- studiolight: Studio Light (nothing -> out color). A light studio as a panorama, made without a picture: a soft box, two strips, a ring of light or a sky with a low sun.
- surface: Surface (surface, source, depth, normal, thickness, roughMap, clearMap, reliefMap, lookMap -> surface surface). Gives a surface a look of its own, for a Shade that lights several surfaces together.
- map: Map (source, surface, camera -> out as its input). Lays a texture on a surface, so it stays in place when the camera moves.
- surfacemasks: Surface Masks (surface -> edges mono, cavities mono, above mono). Finds the edges, the hollows and the top of a solid, each as a mask from 0 to 1: for worn edges, dirt in the corners and dust.
- screenao: Screen AO (source, depth -> out color, ao mono). Darkens the folds, seams and corners of a picture with a depth, from that depth alone: no rays and no world, so it is cheap and calm at once.
- outline: Outline (source, depth, normal, id -> out color, lines mono). Draws lines where a picture with a depth has an edge: the outline of a shape against what is behind it (from the depth), creases where the surface …
- lightspread: Light Spread (source, emission, occluder, mask -> out color, light color). What glows is the light: everything on "emission" shines over the picture, fades with distance and is held back by what stands on "occluder", which …
- glow: Glow (source, mask -> out color). The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- glowlamps: Glow Lamps (mesh -> out points). The parts of a model that glow, as points: one at the middle of every part whose material gives light of itself (the emission of the glTF), the …
- fog: Fog (source, depth, world, camera, glow, light, opening -> out color, air color). Air you can see, between the camera and what stands in the picture.
- surfacefilter: Surface Filter (volume, source -> out volume). Blurs, grows or shrinks a mask over the surface of a shape, in space: it follows the shape round its edges and never bleeds through a thin wall.
- surfaceflow: Surface Flow (volume, source -> out volume). What "from" makes wet runs down over the surface of a shape, in streaks, and dries: rust streaks under edges, rain down a statue, paint that drips.
- volumerender: Volume Render (volume, behind, depth, glow, world, camera, light -> out color, smoke color, depth mono). Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a dark side.
- litpoints: Lit Points (points, camera, surface, surface2, surface3, around -> out color, depth mono). Lights points as real grains: every point is a little ball with a lit side, that covers what is behind it and throws a shadow on the others.

## Examples (larger; the nodes in them)
- "Light: cut shapes under a lamp that follows the pointer": shape, math, blur, rampgen, pointer, lightsrc, lightcast
- "Rays: a gold ring in a photo studio": shape3d, volumecombine, volumesurface, cameraview, lightsrc, studiolight, shade, lens, pointer
- "Displace: a ball becomes a rock, in three steps": shape3d, volumedisplace, volumecombine, cameraview, volumesurface, noise, map, surface, lightsrc
- "Mesh In: a model of your own in the light": meshin, shape3d, volumecombine, cameraview, volumesurface, surface, lightsrc, shade
- "Masks: worn paint and dust on a gear": shape, extrude, cameraview, volumesurface, noise, surfacemasks, map, cache, math
- "Glass: a glass b in front of an ink b, on lime": text, extrude, shape3d, volumecombine, cameraview, volumesurface, surface, lightsrc, shade
- "Caustics: the light that one glass ring bends together, on orange": shape3d, volumecombine, cameraview, volumesurface, surface, lightsrc, shade, kernel, lens
- "Fog: beams of light between letters": text, extrude, cameraview, volumesurface, lightsrc, shade, fog
- "Hand Tracker: a light that you hold between your fingers": camerain, handtracker, renderlines, follow, shape, glow, blend
- "Face Tracker: lines of light on your face, brighter when you open your mouth": camerain, facetracker, renderlines, glow, blend
- "Sand, gold and glass on music": audioin, pointer, sandplate, studiolight, time, shape3d, volumesurface, surface, pattern3d
- "Fog and smoke: a cloud that drifts through the beams and cuts them": text, extrude, cameraview, volumesurface, shape3d, cloud, lightsrc, shade, volumerender
- "A word in the air as a hologram": text, pointer, holo, glow
- "A moving dot as a sculpture of its way through time": shape, lfo, timevolume, volumesurface, cameraview, lightsrc, shade
- "Inside the sphere: a Falloff in space colours lit 3D letters only where they lie inside it": text, extrude, cameraview, volumesurface, lfo, falloff, ramp, surface, lightsrc
- "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text": text, blur, heighttonormal, noise, math, remap, transform, ramp, blend
- "Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone": shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade, screenao, outline
- "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit": shape3d, meshgroup, polydivide, polyextrude, meshcolor, meshmerge, cameraview, rendermesh, lightsrc
- "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall": subnet, shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade
- "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back": sculpt, shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade
- "A rock of distances made polygons with sharp facets, ready to save as a GLB": shape3d, volumedisplace, volumetomesh, meshout, cameraview, rendermesh, lightsrc, shade
- "A low-poly island: turn it with the mouse, the lighthouse answers the pointer": meshin, cameraview, rendermesh, objectpick, follow, lightsrc, shade
- "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows": meshin, cameraview, rendermesh, noise, scatteronsurface, copytopoints, lightsrc, glowlamps, shade
- "Volume Fold: a ball and a ring folded into a crystal that slowly unfolds": shape3d, volumecombine, volumefold, cameraview, volumesurface, lightsrc, shade
- "Glow: shapes that light the shapes around them": shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade
- "Dispersion: a gem that splits light into a rainbow": shape3d, volumecombine, cameraview, volumesurface, surface, lightsrc, shade, kernel, lens
- "Soft spray: a ball eaten by folded gyroid noise, turned with the mouse": shape3d, volumenoise, pointer, cameraview, volumesurface, shade, lightsrc
- "Endless: one block repeated to the horizon, each cell its own size, turn and colour": shape3d, volumerepeat, cameraview, volumesurface, lightsrc, shade, blend
- "Flask: a drink that stays level in a swinging flask of glass": shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade
