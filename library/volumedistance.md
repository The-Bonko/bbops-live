# volumedistance: Volume Distance
Shelf: Volume

Makes a true distance out of any volume: how far every place is from its surface, in the whole box and not only near the shape. Put it behind a Math or a noise on a distance, behind a Volume Code that only says inside or outside, or behind smoke ("from: density") to make a solid of it. Then a Volume Surface, soft shadows, a round seam of a Volume Combine and points that collide work as they should. It is kept in a box of cells and finds the distance in about eight steps, so a shape that moves is followed a few steps behind. It asks the volume before it 7 times: a Cache or a Block before it keeps that cheap.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- volume (volume): the volume: a shape whose distance is no longer true, or a density
- the sliders level, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- from = "distance" (one of distance | density): what says where the surface is: the distance of the volume (below 0 is inside), or its density (above "level" is inside)
- level = 0.5 (0 to 1): for "density": how much there must be to count as inside
- resolution = "96" (one of 32 | 48 | 64 | 96 | 128 | 192): how many cells the box has each way: more is sharper, and eight times the work for twice the number
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in
- example "Reaction: two substances that grow shells inside shells"
- example "Sponge: the same reaction from many specks"
