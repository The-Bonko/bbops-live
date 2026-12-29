# Noise

## Recipes (small graphs to begin from)
- "Letters that drift apart": Every letter is a point, and a stream in space carries it away.
- "Slope blur": The Slope of a second map (here a Noise) says at every place which way is up; the Vector Blur smears the picture along it, on "stream" so the …
- "Height blend": The Blend on "height" lays b where it stands higher than a: here the bricks of a Tile Pattern come up through a Noise.
- "Highpass": The picture minus its Blur keeps only what is finer than the "radius" of the Blur; the Math adds 0.5, so flat is mid grey.
- "Histogram select": A band around one height: 1 where the picture is within 0.05 of "0.5" in the Math, and soft over 0.04 more.
- "Text that wobbles": The flow of a Noise pushes the picture of the text aside.
- "Text made of dust": Points lie on the letters, and a noise makes them restless.
- "A morph that wipes through": A Volume Combine on "morph" goes from a bar to a ring, but only inside its "mask": a hidden ball that an Oscillator moves from left to right and back.
- "Datamosh": The picture is kept in a block and never drawn anew: every step it is only pushed along the way the camera picture moves (an Optical Flow into a …
- "Fireflies": Six points wander over the canvas (Point Noise, "along" on "flat" so they stay at their height), and the Light hangs a lamp at each of them: …
- "A thousand sparks light a wall": More lamps than a Light can be: the sparks are drawn twice.
- "Engraved in lines": A Line Pattern with a picture wired in: the lines get thin where the picture is dark and go away at black, so the picture is engraved in lines.
- "Marble": A Noise is pushed aside by its own flow, so veins appear.
- "Cracks that grow where you click": A click starts the Envelope, and that is the "progress" of the Cracks.
- "Colours that flow": A slow Noise, mapped to the colours of a Ramp: night, lilac, lavender and lime.
- "An ink trail": Two Wanders move a dot of ink over paper.
- "Something that breathes": An Oscillator drives the size of a Shape.
- "Kaleidoscope": A moving Noise, mirrored, cut into four flat colours by a Ramp.
- "Recursive grid": A Tile Pattern that is cut in two again and again, more often where a slow Noise is bright.
- "A mosaic": Every cell of a Cellular Noise takes the colour the picture has in its middle.
- "Glass that follows its points": Points that wander, and a Point Cells that gives each of them the part of the canvas nearest to it.
- "Wandering spots": A few points by chance walk in straight lines (Point Noise "lines", "snap" 4 ways), Points to Field makes soft spots of them, Mono to SDF the …
- "Beads in the light": Every point is a ball in the light, with a shadow.
- "A blind that turns to another picture": The stripes of a Line Pattern are cells: each slat tips over and shows the other picture on its back.
- "A picture engraved in lines": The picture makes the waves of a Line Pattern thicker and thinner.
- "Worn edges": A Noise eats away at the "distance" of the tiles.
- "Stains and dust": A large Noise gives the stains and a fine one the specks.
- "Scratches": Two Line Patterns of thin waves.
- "Lines of a map": Lines where a noise has a round value, every fifth one thicker.
- "A wall of words that sways": The rows slide to and fro, the lower ones further than the upper ones, as rows at different depths.

## Nodes (inputs -> outputs)
- noise: Noise (shift, time -> out mono, flow vector, volume volume). Soft noise between 0 and 1.
- lfo: Oscillator (time -> out value). A number that goes up and down between "min" and "max", again and again.
- cellular: Cellular Noise (nothing -> out mono, edge mono, id mono, distance mono, centre vector, cells cells). Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says.
- warp: Warp (source, by, mask -> out as its input). Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.
- curvedeform: Curve Deform (curves -> out curves). Pushes the lines out of shape: "noise" wobbles them, "wave" runs a wave through them, "twist" turns them more the further they are from the middle …
- pointnoise: Point Noise (points -> out points). A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- cloud: Cloud (volume -> out volume). Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow.

## Examples (larger; the nodes in them)
- "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece": svgin, lfo, curvetransform, curvehit, rasterize
- "Marbling: drops of ink that push each other into rings, combed by hand": colour, blockbegin, noise, warp, inkcomb, inkdrop, colorregions, blockend
- "Living space: planes that make room for each other and for the mouse": layout, pointer, comp, noise, rampgen, mix, stripes, colour, blend
- "Curve Hit: a bell on a sign that feels the pointer, and rings": svgin, curvestyle, curvehit, lfo, math, curvetransform, rasterize, toggle, follow
- "Life: cells that are born and die by their neighbours": noise, blockbegin, kernel, blockend, rampgen
- "Foil letters of blocks that shine as the pointer moves over them": text, noise, pointer, hologram
- "Foil letters that shine as the pointer moves over them": text, noise, pointer, holo
- "Curves: soft edges that are worked out from the path, not blurred": svgin, lfo, rasterize
- "HTML: an info panel of your own HTML and CSS, on a living ground": noise, ramp, lfo, pagein, html, blur, colour, mix
- "HTML: a poster of your own HTML that melts under the pointer": noise, ramp, html, pointer, warp, mix
- "Shuffle: three masks packed in one picture, the channels swapped round": stripes, noise, checkerboard, function, join, shuffle
- "Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow": text, pointer, falloff, noise, warp, blur, ramp, glow
- "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them": noise, remap, cellular, invert, blend, colour, cache, heighttonormal
- "Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest": cellular, remap, ramp
- "Flood stones: the islands of a thresholded noise, each with a gradient and a colour of its own": noise, floodfill, ramp, blend, remap, colour
- "Make it tile: a noise that does not repeat, faded into itself along its seams and laid three times across": noise, transform, ramp
- "A forest on the island: points on the land, a tree on every point": meshin, noise, scatteronsurface, copytopoints, cameraview, rendermesh, lightsrc, shade
- "Volume Pillars: a field of columns that rises and falls with a noise": cameraview, volumesurface, lightsrc, shade, noise, ramp, volumepillars
- "Pour: orange and lime liquid that pours over two lavender letters and runs off them in thin threads, on ink": text, blur, shape, noise, math, colour, mix, fluid2d, blend
- "Melting grid: one ball, repeated": shape3d, noise, function, remap, volumerepeat, cameraview, studiolook
- "Mushrooms: a shape written as code": volumecode, volumerepeat, lfo, cameraview, studiolook
- "Coral from blocks: the same growth, built open": text, extrude, remap, rampgen, blockbegin, noise, function, math, volumecombine
- "Trail: a ball that draws a knot in the air": lfo, shape3d, volumetrail, remap, rampgen, cameraview, studiolook
- "Drift: a letter that is carried off on a flow": text, extrude, noise, cache, blockbegin, volumeadvect, math, volumecombine, blockend
- "Sponge: the same reaction from many specks": shape3d, blockbegin, volumeblur, math, remap, blockend, volumedistance, volumecombine, volumemeasure
- "Type field: a wall of words in a slow current": text, pointnoise, rendertype, subin
