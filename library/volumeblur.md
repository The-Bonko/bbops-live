# volumeblur: Volume Blur
Shelf: Volume

One row of a volume becomes the mean of what lies around each place. On the distance a shape gets rounder: corners go, dents fill. On the density smoke gets softer. In a block that keeps a volume it spreads a little further every step, as ink in water. It asks the volume before it 7 times (or 27): put it right behind a Block Begin or a Cache, not behind a long chain.

## In
- volume (volume): the volume
- mask (mono): where it works: a picture on the canvas, or a shape (inside it)
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- on = "distance" (one of distance | density | heat | colour | age): which row is blurred: "distance" rounds the shape, "density" softens smoke or the answer of a Volume Measure, "heat" and "colour" spread those
- radius = 2 (0 to 50): how far around a place it looks, in % of the canvas height. In a block: no more than a few cells of its grid, or it skips what lies between
- neighbours = "6" (one of 6 | 26): how many places around it are asked: 6 is cheap, 26 is rounder and costs four times as much
- amount = 1 (0 to 1): how much of the blurred row comes through: 0 is the volume as it was

## Used in
- example "Reaction: two substances that grow shells inside shells"
- example "Sponge: the same reaction from many specks"
