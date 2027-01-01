# cache: Cache
Shelf: Utility

Keeps the result of everything before it in a grid, so the nodes after it do not work it out again and again. Put it after a long chain that several nodes read, or in front of a node that asks its input many times (Slope, Warp, Distance). Half and quarter are cheaper and softer. It takes a volume as well: that is kept in a box of cells, as sharp as those are, so what reads it often (a Volume Surface, points that collide) does not work it out again and again.

## In
- source (any): what to keep
- no slider takes a wire

## Out
- out (as its input)

## Sliders (name = start value, range)
- grid = "full" (one of fine | full | half | quarter): the resolution it keeps; "fine" is twice as sharp as the canvas grid (four times the memory)
- between = "straight" (one of straight | smooth): how it is read between its cells: "straight" (each cell to the next, the cells can show as diamonds when it is made larger) or "smooth", round and a little softer; with a Sharp Edge after it a soft mask becomes sharp again
- keep = "distance" (one of distance | density): what is kept: the distance to the surface (for a Volume Surface, rays and points that collide), or the density (for a Volume Render). The other one is still worked out again and again
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128 | 192 | 256 | 384): how many cells the box has each way: more is sharper, and eight times the work for twice the number. Past 256 it is render only: the studio plays 256 on target Render, a render keeps it in full (it is kept again every step, so the proxy is the same picture, only coarser)
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in (3, the recipes and the smallest first)
- example "Drift: a letter that is carried off on a flow"
- example "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them"
- example "Masks: worn paint and dust on a gear"
