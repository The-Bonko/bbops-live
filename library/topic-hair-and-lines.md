# Hair and lines

## Nodes (inputs -> outputs)
- shade: Shade (source, surface, surface2, surface3, surface4, depth, normal, behind, around, world, glow, smoke, thickness, roughMap, clearMap, reliefMap, camera, light, mask -> out color, depth mono, albedo color, emission color, position color, diffuse color, specular color, shadow color). Lights what has depth.
- pointstocurves: Points to Curves (points -> out curves). Draws lines between points, as curves: a line through them in row order, a line for every path of a Curves to Points, pairs, or a web in which every …
- curvestopoints: Curves to Points (curves -> out points). Puts points on curves at equal distances, in order: the first point is at the start of the first path, the last one at the end of the last.
- draw: Draw (nothing -> out curves). Curves you draw yourself.
- route: Route (distance, starts, direction -> out points). The shortest way from every start point to the goal, as a row of points.
- strands: Strands (points, direction, volume, mask -> out points). Grows a strand out of every point: a row of points that starts along the way the point faces and bends with a noise in space, a direction you wire …
- holdtogether: Hold Together (points, shape, volume, mask, links -> out points, hangs value). Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair …
- pointinsert: Point Insert (points -> out points). Between Points Begin and Points End: wherever two points after each other on a line are further apart than "longest", a new point comes in the …
- pointtrail: Point Trail (points -> out points). Draws the way a point has come: behind every point it puts a row of points on the places where it was, as far back as "seconds".
- piecepoints: Piece Points (points -> out points). One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at the end of …
- renderlines: Render Lines (points, camera -> out color, surface surface). Draws points as lines that run through them, from each point to the next.
- brush: Brush (points -> out color, fresh color, push vector). Draws the way that points go, as strokes of a brush with hairs: thin where it is fast, and drier the further it goes.
- hair: Hair (points, volume, camera, push, around -> out color, points points, depth mono). Grows hair out of points, lets it swing and lights it.
- hangingletters: Hanging Letters (points, push -> out color, points points). Hangs every letter of a Text on a cord.

## Examples (larger; the nodes in them)
- "Routes: the shortest ways over the hills": noise, contrast, quantize, rampgen, remap, pointer, colour, follow, mix
