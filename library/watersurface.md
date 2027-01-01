# watersurface: Water Surface
Shelf: Simulate

A thin film of water over the canvas: waves that run, bounce off the edges and fade. The pointer pushes the water where it moves, a press drops a stone (one clear ring), and a slow rain keeps it alive by itself. "out" shows what is wired into "under" (letters, a photo) seen through the water: bent by its slope and lit a little where it tilts. "height", "slope" and "light" are the water on its own: a slope into a Warp, a light into a Math. Anything wired into "push" makes waves too, where it is bright.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- under (color): what lies under the water, seen through it in "out"
- push (mono): where something else pushes the water down, while it is bright (a mask that moves, a sound)
- every slider with a number, as "p:<name>", but substeps

## Out
- height (mono)
- slope (vector) "direction"
- light (mono)
- out (color)

## Sliders (name = start value, range)
- speed = 30 (1 to 200): how fast a wave runs: % of the shorter side of the canvas a second
- fade = 2.5 (0.1 to 60): about how many seconds a wave takes to die away
- edges = "bounce" (one of bounce | open): what a wave does at the edge of the canvas: it comes back, or it runs out
- drag = 1 (0 to 10): how hard the pointer pushes the water where it moves; 0 not at all
- when = "always" (one of always | pressed): the pointer pushes whenever it moves over the water, or only while it is pressed (a finger always is)
- reach = 3 (0.2 to 30): how wide the push of the pointer is, in % of the shorter side
- stone = 1 (0 to 10): how deep the stone of a press goes; 0 drops none
- size = 3 (0.2 to 30): how wide the stone is, in % of the shorter side
- rain = 2 (0 to 60): how many drops fall by themselves a second; 0 none
- drop = 0.25 (0 to 5): how deep a drop of the rain goes
- dropSize = 1.2 (0.2 to 20): how wide a drop of the rain is, in % of the shorter side
- seed = 0 (0 to 99): another seed, the rain falls elsewhere
- pushes = 1 (0 to 20): how hard what comes into "push" pushes
- bend = 12 (0 to 100): for "out": how far what lies under the water is bent by its slope, in pixels
- most = 20 (0 to 200): for "out": how far at most, in pixels, so a steep crest does not tear what is under it
- shine = 0.25 (0 to 2): for "out": how much lighter the water is where it tilts towards the light, and darker where it tilts away
- angle = 135 (-180 to 180): for "out" and "light": where the light comes from, in degrees (135: the top left)
- grid = "full" (one of fine | full | half): how fine the water is worked out: "half" is a quarter of the work and softer, "fine" finer waves for four times the work
- substeps = 3 (1 to 8) [takes no wire]: how many small steps a frame of 1/60 s takes: more lets fast waves run on a fine grid

## Used in (1, the recipes and the smallest first)
- example "Ripples: a word under a thin film of water, the finger drags waves through it and a tap drops a stone"
