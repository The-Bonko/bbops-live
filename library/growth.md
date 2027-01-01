# growth: Growth
Shelf: Simulate

Grows out of what you put in: coral, moss, ice flowers or fine veins. "out" is where it grew, as a mask or a height; "colour" carries the colour of the source along; "age" is 0 where it just grew and goes to 1, for a Ramp. With "where" it only grows in the light parts of a picture. It has a memory, so it starts at nothing.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): where it starts: letters, a Shape, a Brush
- where (mono) "mask": where it can grow: light is good ground, dark is none
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- colour (color)
- age (mono)

## Sliders (name = start value, range)
- kind = "frost" (one of coral | moss | frost | veins): what grows: "coral" are winding walls, "moss" spots that divide, "frost" ice flowers with six arms, "veins" fine branches
- speed = 0.6 (0 to 1): how fast it grows; 0 stands still
- size = 0.6 (0.15 to 1): how large the walls and spots are
- reach = 0 (0 to 4000): about how far it grows from where it started, in pixels; 0 goes on until it meets the edge
- lasts = 0 (0 to 600): seconds before a place dies again, and rests a moment; 0 stays
- turn = 0 (-180 to 180): how the arms are turned, in degrees
- clear = 0 (0 to 1): starts again at nothing while it is above 0.5
- grid = "fine" (one of fine | full | half): how fine it grows. A finer grid gives finer branches, and takes longer to get as far

## Presets
- Coral: {"kind":"coral","size":0.6,"speed":0.7}
- Moss: {"kind":"moss","size":0.35,"speed":0.8}
- Frost: {"kind":"frost","speed":0.6}
- Veins: {"kind":"veins","speed":0.5}

## Used in (1, the recipes and the smallest first)
- recipe "Ice that grows over a logo"
