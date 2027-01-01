# lightgather: Light Gather
Shelf: Light

Makes every point a small lamp, for as many points as you like: sparks, embers, fireflies, the letters of a neon word. The light of all of them is gathered in a coarse box of cells in space, once a step, and a Shade reads that box. Wire it into "glow" of a Shade. A point shines in its own colour. Gathered light casts no shadows and is as coarse as the box: for a lamp that needs a shadow or a sharp gloss use a Light.

## In
- points (points): the points that shine: each in its own colour. A point of size 0 gives no light
- the sliders intensity, reach, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- intensity = 1 (0 to 50): how bright every point is
- reach = 6 (0.2 to 100): how far a point shines, in % of the canvas height: at this distance a surface gets the full colour of the point, at twice the distance a quarter
- size = "no" (one of no | counts): "counts": a larger point is a brighter lamp, by its size
- most = "512" (one of 128 | 512 | 2048): how many points are looked at, from the first: every cell of the box asks all of them every step, so twice as many is twice the work
- resolution = "24" (one of 16 | 24 | 32 | 48): how many cells the box has each way. Light is soft, so a few are enough; twice the number is eight times the work
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in (2, the recipes and the smallest first)
- recipe "Sparks in smoke"
- recipe "Sparks that light a word"
