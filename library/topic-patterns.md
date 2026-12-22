# Patterns

## Recipes (small graphs to begin from)
- "Cracks": A Cracks: old paint, rock or broken glass.
- "Cracks that grow where you click": A click starts the Envelope, and that is the "progress" of the Cracks.
- "Kaleidoscope": A moving Noise, mirrored, cut into four flat colours by a Ramp.
- "Recursive grid": A Tile Pattern that is cut in two again and again, more often where a slow Noise is bright.
- "Tiles that turn over": A picture lies on the tiles of a Tile Pattern.
- "Blocks in the light": Thick tiles that each tip their own way.
- "A mosaic": Every cell of a Cellular Noise takes the colour the picture has in its middle.
- "Ice that grows over a logo": Growth starts in the letters and goes out from there.
- "A blind that turns to another picture": The stripes of a Line Pattern are cells: each slat tips over and shows the other picture on its back.
- "A picture engraved in lines": The picture makes the waves of a Line Pattern thicker and thinner.
- "Loops that turn, with light running through": Every tile of the Truchet turns a quarter at its own moment.
- "Woven cloth": Every strand has a number of its own for its colour, and "height" makes it round and lets it go under the next one.
- "Worn edges": A Noise eats away at the "distance" of the tiles.
- "Scratches": Two Line Patterns of thin waves.

## Nodes (inputs -> outputs)
- checkerboard: Checkerboard (nothing -> out mono). A checkerboard of 0 and 1, turned around the middle of the canvas.
- stripes: Line Pattern (picture -> out mono, distance mono, along mono, height mono, id mono, centre vector, size vector, cells cells). Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a maze, where …
- tiles: Tile Pattern (density -> out mono, distance mono, id mono, cells cells, centre vector, size vector, place vector). Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- cellular: Cellular Noise (nothing -> out mono, edge mono, id mono, distance mono, centre vector, cells cells). Cells around random points: "out" is the distance to the nearest point (0 at the point, about 1 at the edge of the cell), or what "type" says.
- cellstagger: Cell Stagger (cells, time, place, picture -> out mono). Gives every cell of a pattern its own moment: one after another they go from 0 to 1.
- cracks: Cracks (place -> out mono, distance mono, id mono, centre vector, cells cells). Cracks that grow, and the pieces between them.
- mirror: Mirror (source, mask -> out as its input). Mirrors the input across a line, or repeats it side by side ("tile").
- polar: Polar (source, mask -> out as its input). "unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the bottom of …
- celltransform: Cell Transform (source, cells, amount, back, mask -> out color, normal color, side mono). Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a thickness …
- curveduplicate: Curve Duplicate (curves, along, points -> out curves). Copies curves in a grid, a ring, a line, or along another curve.
- pattern: Point Pattern (nothing -> out points). Makes points in a pattern.
- pointvalue: Point Value (nothing -> out value). Gives a number of the point a picture is drawn at, so every copy can be another shape.
- cellpoints: Cells to Points (cells, colour, mask -> out points). Gives every cell of a pattern a point in its middle, as large as the cell.
- rendercells: Render Cells (points, cells, source, back -> out color). Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it goes, with its …
- circlepack: Circle Packing (points, distance -> out points). Lays a circle at every point, as large as it can be between the edge of a shape and the circles laid before it: a shape filled with circles of many …
- growth: Growth (source, where -> out mono, colour color, age mono). Grows out of what you put in: coral, moss, ice flowers or fine veins.
- shapecloner: Shape Cloner (falloff, shape, time, camera -> out color, points points). Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time.

## Examples (larger; the nodes in them)
- "Point Tracker and Corner Pin: a poster that sticks to a wall that moves": tiles, ramp, cornerpin, lfo, transform, pointtracker, text, colour, blend
- "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile": pointer, blendspace, comp, tiles, scenes
- "Poster wall: pull a poster off, and the next one hangs there": counter, colour, text, stripes, mix, switch, cloth
- "Cloth: a striped cloth that falls over a ball, on lilac": shape3d, volumecombine, cameraview, colour, stripes, mix, cloth
- "Letters packed with circles that just touch": text, monosdf, scatter, circlepack, renderpoints
- "Tiles: a wall that turns over into another picture": colour, shape, mix, stripes, pointer, time, math, hold, tiles
- "A photo engraved in lines": image, convert, invert, stripes, rampgen
- "Music as the grooves of a record": audioin, spectrum, stripes, remap, polar, shape, math, rampgen
