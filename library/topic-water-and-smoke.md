# Water and smoke

## Recipes (small graphs to begin from)
- "Smoke that rises": Smoke wells up from a small Shape.
- "Rings that travel outwards": A wave that starts at the edge of a Shape.
- "Paint with the mouse": A Brush with nothing wired in follows the mouse or a finger.
- "Smoke from the mouse": The place of the Pointer is where the smoke comes from.

## Nodes (inputs -> outputs)
- surfacesmooth: Surface Smooth (depth, source, value -> depth mono, normal color, out color, value mono). Melts the balls of a Render Points into one skin: it smooths a depth, and only joins what lies close together in depth, so a drop in front of the …
- inkdrop: Ink Drop (source, mask -> out color). A drop of colour falls and grows, and pushes what is around it outward, keeping its area: an older drop becomes a thin ring around the new one, as …
- inkcomb: Ink Comb (source, mask -> out as its input). The pointer pulls colour along the way it moves, most on its own line and less further away, as a stylus pulled through ink on water.
- colorregions: Color Regions (source, mask -> out color). Snaps every place to the nearest pair of colours of a palette, so a blur between two colours becomes the edge between them, and nothing in between …
- pointflow: Point Flow (points, flow, mask -> out points). Lets points go along with a flow, between Points Begin and Points End: each point reads the direction at its own place and takes over that speed, …
- fluidsurface: Fluid Surface (points, behind, camera, light, around -> out color, surface surface, depth mono, normal color, thickness mono, mask mono, material mono). Makes one liquid skin out of points: water, paint, goo.
- fluid3d: Fluid 3D (source, world -> out points). Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cloud: Cloud (volume -> out volume). Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow.
- pointstovolume: Points to Volume (points -> out volume). Makes a volume out of points, kept in a box of cells.
- smoke3d: Smoke 3D (source, world -> out volume). Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises, curls and …
- volumedetail: Volume Detail (volume -> out volume). Gives a coarse smoke fine structure: a noise eats wisps out of its edges, puts grain in its thick parts and pushes it about.
- volumerender: Volume Render (volume, behind, depth, glow, world, camera, light -> out color, smoke color, depth mono). Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a dark side.
- pressure: Pressure 2D (flow, walls, source -> flow vector, pressure mono). Makes a flow behave as a fluid: where it piles up it is pushed aside, so it curls, and it goes around walls.
- smoke: Smoke 2D (source, walls -> smoke mono, heat mono, flow vector). Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls".
- wave: Wave 2D (distance, age -> front mono, trail mono). A wave that travels over a distance field, worked out ("calculate") or as a surface that moves like water ("simulate").
- wetpaint: Wet Paint (paint, push, flow -> out color, height mono, wet mono, painted mono, layer color, loop color). Paper that remembers paint: what comes into "paint" is wet, creeps until the paper stops it, mixes as pigment (blue and yellow give green), and …
- fluid2d: Fluid 2D (source, walls, dye, flow -> dye color, density mono, velocity vector). A liquid in the plane of the picture: it pours out of "source", falls, runs around "walls" in thin threads and drops, and gathers into pools.
- watersurface: Water Surface (under, push -> height mono, slope vector, light mono, out color). A thin film of water over the canvas: waves that run, bounce off the edges and fade.
- livingpaint: Living Paint (points, stencil, flow -> out color, height mono, wet mono, painted mono). A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio).

## Examples (larger; the nodes in them)
- "Water: waves that meet and run through each other": shape, pointer, math, distance, wave, contourlines, ramp
- "Smoke: light smoke that rises around two lime shapes, on deep green": shape, math, smoke, colour, mix, kernel, lens
- "Water: clear water that splashes into a blue dish, with the light it bends": pattern3d, shape3d, fluid3d, cameraview, lightsrc, fluidsurface, volumesurface, volumecombine, pointstodensity
- "Volumes: a glowing ball inside a dark cloud": shape3d, cloud, volumecombine, smoke3d, volumedetail, volumecache, volumerender, glow, tonemap
- "Volumes: a fire, and the smoke it leaves": shape3d, smoke3d, volumedetail, volumecache, volumerender, glow, tonemap, lightsrc
- "Volumes: the fire in house colours": shape3d, smoke3d, volumedetail, volumecache, volumerender, tonemap, convert, rampgen, glow
- "Marbling: drops of ink that push each other into rings, combed by hand": colour, blockbegin, noise, warp, inkcomb, inkdrop, colorregions, blockend
- "Ripples: a word under a thin film of water, the finger drags waves through it and a tap drops a stone": colour, text, blend, watersurface
- "Slime: goop on the points of a fluid": pattern3d, fluid3d, cameraview, goop
