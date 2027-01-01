# fluid2d: Fluid 2D
Shelf: Simulate

A liquid in the plane of the picture: it pours out of "source", falls, runs around "walls" in thin threads and drops, and gathers into pools. Nothing of it gets lost, and every cell holds one bit of it with its own place inside the cell, so a thread one pixel wide stays one. The pointer stirs it. "dye" is the liquid in the colour it was poured in (a picture with coverage), "density" how much liquid there is (a mask), "velocity" how fast it goes (pixels per second), for a Trail, a Warp or a Light Cast.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (mono) "mask": where liquid wells up: a Shape, the letters of a Text. It fills its cells at "emit" while it is there: fade it out (an Envelope on its opacity) to pour once
- walls (mono) "mask": what the liquid runs around: every place above 0.5. A soft edge (a Blur in front) gives it a smoother way around
- dye (color): the colour of what wells up at each place; without it, "color"
- flow (vector): a stream that takes the liquid along (see "drag"), and the speed that new liquid starts with, in pixels per second: a Noise, a Smoke
- every slider with a number, as "p:<name>", but substeps

## Out
- dye (color)
- density (mono) "mask"
- velocity (vector) "flow"

## Sliders (name = start value, range)
- gravity = 500 (-5000 to 5000): how hard it is pulled down, in pixels per second per second; below 0 it falls up
- pressure = 1 (0 to 4): how hard it keeps its volume: low is soft and squashes into thin sheets, high is water that splashes
- rest = 1 (0.3 to 3): how full it wants to be, against how full the source fills it: above 1 it draws together into threads and drops, below 1 it spreads out wide and thin
- cohesion = 0.25 (0 to 1): how much it holds together where it is pulled apart: more makes long threads and round drops, 0 falls apart into spray
- viscosity = 0.1 (0 to 1): how thick it is: 0 is water, 0.5 is oil, 1 is honey
- spread = 0.1 (0 to 1): how much it smears out in every step: 0 keeps the finest threads, 1 is soft and blurred
- limit = 3000 (50 to 20000): how fast it may go at most, in pixels per second. The grid sets a limit of its own as well: more "substeps" lets it go faster
- stir = 1 (0 to 1): how much the pointer takes the liquid along where it moves
- radius = 60 (5 to 600): how far around the pointer it stirs, in pixels
- emit = 1 (0 to 1): how fast the source fills up: 1 at once, lower lets it come out thinner
- color = [0.83,1,0.24] (a list of 3): the colour of the liquid where no "dye" is wired
- drag = 0.2 (0 to 1): with "flow" wired: how much the stream takes the liquid along in every small step
- clear = 0 (0 to 1): an empty canvas while it is above 0.5: wire the "held" of a Key into it
- edges = "walls" (one of walls | open bottom | open): what the edges of the canvas do: "walls" hold the liquid, "open bottom" lets it run out at the bottom (for a source that keeps pouring), "open" lets it go everywhere
- substeps = 3 (1 to 8) [takes no wire]: small steps in a step, at a cell of 3 pixels: more is steadier and lets it go faster, and costs as many times the work. A finer grid or quality takes more by itself, so it pours as fast on every grid
- grid = "full" (one of fine | full | half): how fine the liquid is: "fine" has twice as many cells across, for threads half as thin, at four times the work; "half" is cheap

## Presets
- Ink: {}
- Water: {"pressure":2,"cohesion":0.05,"viscosity":0.02,"rest":1}
- Honey: {"viscosity":0.85,"cohesion":0.5,"gravity":300,"pressure":0.6}
- Mercury: {"rest":1.8,"cohesion":0.8,"pressure":1.5,"viscosity":0.05}

## Used in (1, the recipes and the smallest first)
- example "Pour: orange and lime liquid that pours over two lavender letters and runs off them in thin threads, on ink"
