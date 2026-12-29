# Patterns

## Recipes (small graphs to begin from)
- "Slope blur": The Slope of a second map (here a Noise) says at every place which way is up; the Vector Blur smears the picture along it, on "stream" so the …
- "Height blend": The Blend on "height" lays b where it stands higher than a: here the bricks of a Tile Pattern come up through a Noise.
- "Colour that spreads from shapes": Every letter gets a colour of its own (Flood Fill), and the Mono to SDF carries that colour out to every place around the letters: each place takes …
- "Rings of tiles": A Tile Pattern on "polar": rings around the middle, each cut in wedges.
- "Dry mud": The pieces between the cracks get a height: a Blur makes the cracks soft and a Remap turns them over, so a crack is low and a piece is high with a …
- "Engraved in lines": A Line Pattern with a picture wired in: the lines get thin where the picture is dark and go away at black, so the picture is engraved in lines.
- "Cracks": A Cracks: old paint, rock or broken glass.
- "Cracks that grow where you click": A click starts the Envelope, and that is the "progress" of the Cracks.
- "An ink trail": Two Wanders move a dot of ink over paper.
- "Kaleidoscope": A moving Noise, mirrored, cut into four flat colours by a Ramp.
- "Recursive grid": A Tile Pattern that is cut in two again and again, more often where a slow Noise is bright.
- "Tiles that turn over": A picture lies on the tiles of a Tile Pattern.
- "Blocks in the light": Thick tiles that each tip their own way.
- "A mosaic": Every cell of a Cellular Noise takes the colour the picture has in its middle.
- "Glass that follows its points": Points that wander, and a Point Cells that gives each of them the part of the canvas nearest to it.
- "Ice that grows over a logo": Growth starts in the letters and goes out from there.
- "Shapes that open one after another": One Shape on every point.
- "A blind that turns to another picture": The stripes of a Line Pattern are cells: each slat tips over and shows the other picture on its back.
- "A picture engraved in lines": The picture makes the waves of a Line Pattern thicker and thinner.
- "Loops that turn, with light running through": Every tile of the Truchet turns a quarter at its own moment.
- "Woven cloth": Every strand has a number of its own for its colour, and "height" makes it round and lets it go under the next one.
- "Worn edges": A Noise eats away at the "distance" of the tiles.
- "Scratches": Two Line Patterns of thin waves.

## Nodes (inputs -> outputs)
- checkerboard: Checkerboard (nothing -> out mono). A checkerboard of 0 and 1, turned around the middle of the canvas.
- stripes: Line Pattern (picture, flow -> out mono, distance mono, along mono, height mono, id mono, centre vector, size vector, cells cells). Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a maze, where …
- tiles: Tile Pattern (density, flow -> out mono, distance mono, id mono, cells cells, centre vector, size vector, place vector). Tiles in ten layouts: 1 inside a tile and 0 in the gaps.
- cellular: Cellular Noise (nothing -> out mono, edge mono, id mono, distance mono, centre vector, cells cells). Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says.
- cracks: Cracks (place -> out mono, distance mono, id mono, centre vector, cells cells). Cracks that grow, and the pieces between them.
- mirror: Mirror (source, mask -> out as its input). Mirrors the input across a line, or repeats it side by side ("tile").
- polar: Polar (source, mask -> out as its input). "unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the bottom of …
- celltransform: Cell Transform (source, cells, amount, back, mask -> out color, normal color, side mono). Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a thickness …
- floodfill: Flood Fill (source -> out color, id mono, gradient mono, size vector, centre vector, place vector, distance mono, cells cells). Finds the islands of a mask: every patch that hangs together, across and up and down, is one, as every letter of a title, every blob of a …
- curveduplicate: Curve Duplicate (curves, along, points -> out curves). Copies curves in a grid, a ring, a line, or along another curve.
- pattern: Point Pattern (nothing -> out points). Makes points in a pattern.
- pointvalue: Point Value (nothing -> out value). Gives a number of the point a picture is drawn at, so every copy can be another shape.
- cellpoints: Cells to Points (cells, colour, mask -> out points). Gives every cell of a pattern a point in its middle, as large as the cell.
- rendercells: Render Cells (points, cells, source, back -> out color). Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it goes, with its …
- peakpoints: Peaks to Points (field -> out points). Puts a point on every peak of a field: the places that are higher than all around them, such as the drops of rain in a field of water, the bright …
- pointcells: Point Cells (points -> out mono, id mono, distance mono, centre vector, colour color, cells cells). Cells from your own points: every place joins the point that is nearest, so each point gets a piece of the canvas, and the pieces move with the …
- circlepack: Circle Packing (points, distance -> out points). Lays a circle at every point, as large as it can be between the edge of a shape and the circles laid before it: a shape filled with circles of many …
- stagger: Stagger (points, time, picture, place -> out points). Gives every point its own moment: one after another they go from 0 to 1.
- growth: Growth (source, where -> out mono, colour color, age mono). Grows out of what you put in: coral, moss, ice flowers or fine veins.
- shapecloner: Shape Cloner (falloff, shape, time, camera -> out color, points points). Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time.

## Examples (larger; the nodes in them)
- "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile": pointer, blendspace, comp, tiles, scenes
- "Poster wall: pull a poster off, and the next one hangs there": counter, colour, text, stripes, mix, switch, cloth
- "Cloth: a striped cloth that falls over a ball, on lilac": shape3d, volumecombine, cameraview, colour, stripes, mix, cloth
- "Letters packed with circles that just touch": text, monosdf, scatter, circlepack, renderpoints
- "Neighbours: every letter has its own piece of ground": text, pointnoise, pointcells, rampgen, celltransform, rendertype, blend
- "Tiles: a wall that turns over into another picture": colour, shape, mix, stripes, pointer, time, math, hold, tiles
- "Shuffle: three masks packed in one picture, the channels swapped round": stripes, noise, checkerboard, function, join, shuffle
- "Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest": cellular, remap, ramp
- "Fingerprint: stripes that flow around a word, a period apart, splitting where the flow turns": text, edgeflow, stripes, colour, blend
- "Cobbles: rows of tiles that bend around a word, laid along the flow of its outline": text, edgeflow, tiles, ramp, blend
- "A photo engraved in lines": image, convert, invert, stripes, rampgen
- "Music as the grooves of a record": audioin, spectrum, stripes, remap, polar, shape, math, rampgen
