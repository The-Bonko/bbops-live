# volumetrail: Volume Trail
Shelf: Recipes

A moving shape leaves the way it went behind as a solid, in real 3D: wire a shape that moves into "shape" (a Shape 3D or an Extrude with an LFO on its place, a hand). "fade" lets the old part get thinner until it is gone; at 0 it stays for ever. The volume that comes out knows how old each part is: put a Ramp behind it with "on: age" and "to: colour" (and a Remap before it for the seconds). Inside are a Block Begin, a Math, a Volume Combine and a Block End: press I to see them, and "Make editable" to change more.

## In
- shape (volume): the shape that moves: it is added to the trail at every step
- every slider with a number, as "p:<name>", but room

## Out
- out (volume)

## Sliders (name = start value, range)
- fade = 0.02 (0 to 2): how much thinner the old part gets every step, in % of the canvas height: 0 keeps it for ever
- join = 4 (0 to 100): how round the shape flows into its trail, in pixels
- resolution = "96" (one of 48 | 64 | 96 | 128 | 192): how many cells the box of the trail has each way: more is sharper and heavier
- room = 90 (10 to 400) [takes no wire]: how large the box is that holds the trail, in % of the canvas height: what goes out of it is cut off

## Used in (1, the recipes and the smallest first)
- example "Trail: a ball that draws a knot in the air"
