# pointstovolume: Points to Volume
Shelf: Volume

Makes a volume out of points, kept in a box of cells. With "as: shape" every point is a ball of its own size and all together are one solid shape. With "as: goop" the balls melt into each other as soft clay, and the colours of the points flow along. With "as: density" it counts how many points are where: thick where many are close together, for a Volume Render, as dust or smoke (it also holds how fast they move there). It is worked out again every picture, so it follows points that move. Look at it with a Volume Surface and a Shade, or let other points collide with it. Points outside the box (the tab Box) are left out; a smaller box is sharper, and a point should be at least as large as a cell of the box.

## In
- points (points): the points; z is their depth, so a Camera does not go in front of this node but into the Volume Surface behind it
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- as = "shape" (one of shape | goop | density): "shape": a solid skin around the points, for a Volume Surface. "goop": the same, but the balls melt into each other. "density": dust, for a Volume Render
- amount = 1 (0 to 1000) [only when as is density]: for "density": how much every point adds. At 1 it is as thick as full smoke where there is one point in every cube of 1% of the canvas height
- scale = 1 (0 to 20): makes every ball larger or smaller
- smooth = 8 (0.1 to 200) [only when as is goop]: for "goop": how far the balls melt into each other, in pixels. Balls that lie closer together than this become one soft shape, and where many overlap the shape swells a little
- tint = "points" (one of points | none) [only when as is goop]: for "goop": "points" gives the shape the colours of its points, flowing into each other where the balls melt. "none": it has no colour of its own, so a Surface or a Shade picks one
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- band = 12 (1 to 200): how far around the balls the distance is known, in pixels. Further away it is this much: enough for a ray or a point that comes nearer
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128 | 192 | 256): how many cells the box has each way: more is sharper, and eight times the work for twice the number
- slices = "8" (one of 4 | 8 | 16 | 32 | 64): how many layers of the box one point is drawn into. A point reaches as far in depth as these layers do: raise it when large points look cut off at the front and the back (it costs as much more)
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in (3, the recipes and the smallest first)
- example "Lava lamp: a word in goop"
- example "Goop: balls that melt into each other"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
