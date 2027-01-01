# elastic: Elastic
Shelf: Simulate

Makes a picture a sheet of rubber. The mouse takes it along, a press holds it so you can pull it out of shape, and when you let go it swings back. It stretches and never folds over, so words stay words. Wire a place into "pos" for something else than the mouse, such as the "pos" of a Hand Tracker, with its "down" into "hold" and its "seen" into "on". For letters alone, leave "source" empty and wire "move" into "move" of their Render Type: they are pulled themselves, so they stay sharp and it costs little. With a picture of letters in "source", set "grid" of that Render Type to "fine". "move" and "grow" are for points too: into "move" (with "amount" 1) and "size" of a Point Effector.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the picture on the sheet
- pos (vector): where it is touched, 0 to 1 over the canvas; the mouse when nothing is wired in
- hold (value): from 0 to 1: how firmly it is held; the button of the mouse when nothing is wired into "pos"
- on (value): whether something touches it at all, 1 or 0
- every slider with a number, as "p:<name>", but waves

## Out
- out (color)
- move (vector) "direction"
- strain (mono)
- grow (mono)

## Sliders (name = start value, range)
- gives = "near the pointer" (one of the whole sheet | near the pointer): "the whole sheet": the further you pull, the larger the part that goes along, and it runs on in waves when you let go. "near the pointer": only what lies under the pointer moves, as one piece
- radius = 24 (2 to 100): how large the part is that you take along, in % of the canvas height
- swell = 0.5 (-1 to 1): how much it swells up under the pointer: 0 is not, below 0 it is pressed in
- pull = 0.4 (0 to 1): how much it goes along with a pointer that only passes over it; held it always goes along
- time = 0.8 (0.05 to 10): about how many seconds it takes to go back
- bounce = 0.6 (0 to 1): 0 goes back without swinging, 1 swings for a long time
- waves = 0.6 (0 to 1) [takes no wire] [only when gives is the whole sheet]: how fast a pull runs on through the sheet: at 0 every place swings by itself
- most = 30 (1 to 200): how far it can be pulled out of its place, in % of the canvas height

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"gives":"the whole sheet","radius":34,"time":1.1,"bounce":0.7,"most":45}

## Used in (2, the recipes and the smallest first)
- recipe "Words along a shape that you pull"
- example "Rubber: rings of words that you pull open"
