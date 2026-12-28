# standingwave: Standing Wave
Shelf: Generate

The figure of a plate that rings: "petals" around the middle and "rings" from the middle out. "out" is its height (0.5 is where it stands still), "lines" the still lines, where sand would gather, "distance" how far the nearest one is in pixels, "pull" the way to it, for a Point Force, and "mask" the plate itself. Wire "out" of a Notes into "notes" and every note adds a figure of its own, so each chord has its own drawing; while nothing sounds it is the figure of the sliders. "petals" and "rings" may lie between two whole numbers, so one figure flows into the next.

## In
- notes (mono): the "out" of a Notes, or any picture: twelve columns, one for each note, and how bright a column is says how much of its figure there is. Nothing wired, or all dark: the figure of the sliders
- every slider with a number, as "p:<name>"

## Out
- out (mono)
- lines (mono)
- distance (mono) "distance"
- pull (vector)
- mask (mono)

## Sliders (name = start value, range)
- shape = "round" (one of round | square): the plate
- petals = 6 (0 to 16): how often the figure comes back around the middle; on a square plate how many waves go one way
- rings = 3 (0 to 14): how many still rings lie between the middle and the edge; on a square plate how many waves go the other way
- rich = 0 (0 to 1): adds three finer figures to that of the sliders, so it becomes an ornament: rings, beads and petals inside petals. 0 is the one figure
- turn = 0 (-3600 to 3600): turns the figure on its plate, in degrees
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- size = 90 (1 to 400): how wide the plate is, in % of the canvas height
- width = 6 (0.5 to 200): for "lines": how wide they are, in pixels

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}
