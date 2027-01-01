# trail: Trail
Shelf: Simulate

Remembers what came in and lets it fade. With a flow wired in, what it holds drifts along that flow (pixels per second): ink in a stream. "drive" changes "fade" per place: a trail that lasts longer where the drive is bright.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any): what to add
- flow (vector): a direction (x, y) in pixels per second
- drive (mono): how much of the fade time, per place: white is all of it, black none (see "drive")
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "brightest" (one of brightest | add): "brightest" keeps the brighter of what it holds and what comes in, "add" sums them
- grid = "full" (one of fine | full | half): how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper
- fade = 2 (0.05 to 20): seconds before it has faded
- gain = 1 (0 to 10): how much of the input is added per second (mode "add")
- drive = 1 (-2 to 2): how strongly the input "drive" steers "fade": 0 is off, 1 is "fade" times drive, negative turns it around
- between = "straight" (one of straight | smooth): how it is read between its cells: "straight" (each cell to the next, the cells can show as diamonds when it is made larger) or "smooth", round and a little softer; with a Sharp Edge after it a soft mask becomes sharp again

## Used in (4, the recipes and the smallest first)
- recipe "A trail behind the mouse"
- recipe "A skeleton of light"
- example "Veins: points that follow their own trail into veins"
- example "Kinetic type: three arrangements of one word, without keys"
