# volumedetail: Volume Detail
Shelf: Volume

Gives a coarse smoke fine structure: a noise eats wisps out of its edges, puts grain in its thick parts and pushes it about. The noise travels with the smoke (it follows the row "velocity" of the volume), so it does not swim. Wire it between a Smoke 3D and a Volume Render, with the same box (the tab Box). It is worked out for every place that is asked: a Cache with "keep" on density behind it, at 192 or 256, makes it much faster.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- volume (volume): the smoke: its density is refined, and its velocity says how the detail travels
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- erosion = 0.7 (0 to 2): how much the noise eats away where the smoke is thin: wisps and holes at the edges. Thick smoke stays
- core = 0.5 (0.001 to 20): how thick smoke has to be to count as thick, and stay. Lower it for a thin haze, or the erosion eats all of it
- grain = 0.5 (0 to 2): how much the noise makes thick smoke thicker and thinner inside
- turbulence = 0 (0 to 400): how far the noise pushes the smoke aside, in pixels: curls on the edge that the cells of the smoke are too coarse for (it costs as much again)
- scale = 6 (0.2 to 200): how large the largest detail is, in % of the canvas height. About two cells of the smoke is where the smoke itself stops
- layers = "3" (one of 1 | 2 | 3 | 4 | 5): how many noises on top of each other, each half as large: more gives finer wisps and costs more. Finer than a cell of what reads it (a Cache) shows as grit
- seed = 0 (0 to 1000): another number is another noise
- hold = 1 (0.1 to 30): seconds the detail travels with the smoke before it is renewed. Longer lets the flow stretch it into streaks; shorter keeps it round, and under half a second it starts to swim
- speed = 1 (0 to 2): how fast time goes for the detail: give it what "speed" of the smoke has, so both freeze together
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128 | 192 | 256): how many cells the map has that says where the smoke came from. It is smooth, so half the cells of the smoke is enough
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in
- example "Volumes: a glowing ball inside a dark cloud"
- example "Volumes: a fire, and the smoke it leaves"
- example "Volumes: the fire in house colours"
