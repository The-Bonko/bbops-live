# fluid3d: Fluid 3D
Shelf: Points

Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest. The points of "source" (a Point Pattern on "ball" or "random 3d") are the water as it starts. Wire a Fluid Surface behind it to see it as one liquid, or Render Points to see the points. With "body" on "jelly" it keeps the shape of its source and wobbles, as pudding. It stays inside a box (the tab Box), and solid shapes go into "world". It wants about four points or more for every cell the water fills: with fewer points choose a lower "resolution".

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (points): the water as it starts, filled with points (at most 65536, or more with "points" on the tab Solver). Points that only lie on a surface make a thin sheet
- world (volume): solid shapes the water flows around. One that moves pushes the water. Make them at least two cells thick (see "resolution"), or water leaks through
- the sliders gravity, viscosity, cohesion, room, speed, calm, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- gravity = 1800 (-10000 to 10000): how hard the water is pulled down, in pixels per second, per second; below 0 it falls up
- viscosity = 2 (0 to 1000): how thick it is: 0 is water, 20 is oil, 100 is honey. What it can be at most grows with "substeps"
- cohesion = 0.2 (0 to 1): how much it holds together where it is pulled apart: more makes strings and drops, 0 makes loose spray
- room = 1 (0.2 to 4): how much room the water takes at rest: 1 is as much as its source had, 2 is twice as much
- speed = 1 (0 to 2): how fast time goes for the water: 0 freezes it
- body = "liquid" (one of liquid | jelly): "liquid" flows and forgets its shape. "jelly" remembers the shape of its source: it wobbles, gives where it is pushed and springs back, as pudding does
- firm = 0.5 (0 to 1) [takes no wire] [only when body is jelly]: how well the jelly keeps its shape: 0.2 is a pudding that sags and shakes for a long time, 1 is firm rubber. It is the same in coarse and in fine cells, as long as the cells can carry it: a firm jelly in fine cells or in a small box asks for more "substeps"
- grip = 0 (0 to 1) [takes no wire] [only when body is jelly]: how well the jelly holds on to what it touches, the sides of its box and the shapes in "world": 0 slides, 1 sticks. A pudding that sticks to its plate wobbles and stays where it is
- melt = 0 (0 to 20) [takes no wire] [only when body is jelly]: how fast the jelly forgets its shape: 0 never, 1 slowly, 10 within a second, and then it flows as a thick liquid. Wire a Button into it and it melts when you say so
- colors = "keep" (one of keep | mix | paint): "keep": every point keeps the colour its source gave it, so two colours stay two colours however long they are stirred. "mix": points that meet share their colour, as two paints do: orange poured into lavender marbles and then blends. "paint": the same, but the colours mix as pigments do and not as light: yellow and blue make green where "mix" makes grey, and a little dark paint goes a long way. With either the solver costs about half as much again
- bands = "3" (one of 3 | 6) [only when colors is paint]: for "paint": how much the paint knows of its colour. "3" mixes red, green and blue each by itself. "6" makes a spectrum of six bands of every colour, from violet to deep red, and mixes those, as a paint box does: cyan and magenta make blue, magenta and yellow red, yellow and blue a brighter green. It costs one more round of the points, about as much again as mixing itself
- cover = "" (text) [only when colors is paint]: for "paint": the name of a number on the points that says how strongly their paint covers, as a Point Attribute writes it. 1 is as any paint; a white with 4 (20 at most) lightens a strong colour the way white paint does, and a glaze with 0.2 hardly shows in a mix. Empty: every paint covers as much, so a dark one wins. With "bands" on 3 it costs one more round of the points
- mix = 0.3 (0 to 1) [takes no wire] [only when colors is mix or paint]: how fast colours blend where the fluid moves: 0.1 keeps marbled streaks for a long time, 0.3 blends in a few seconds, 1 blends at once
- number = "" (text) [only when colors is mix or paint]: the name of one number on the points that mixes along with their colour, such as the "material" a Point Attribute wrote (0 on one paint, 1 on the other). A Fluid Surface with the same name in its "material" then knows which material is where, also where the two have mixed. Empty: only the colours mix
- rest = 0.1 (0 to 1) [takes no wire] [only when colors is mix or paint]: how much of "mix" is left in fluid that lies still: 0 keeps the streaks as they came to rest, 1 goes on blending until all of it is one colour
- substeps = 4 (1 to 16) [takes no wire]: how many small steps are taken per frame of 1/60 s: more makes the water less springy and costs as much more
- calm = 5 (0 to 50): how quickly slow water comes to rest; fast water does not notice. 0 lets it slosh on for a long time
- stiff = 1 (0.1 to 1) [takes no wire] [only when pressure is squeeze]: how hard it is to squeeze the water: lower makes it springy, like jelly
- resolution = "48" (one of 24 | 32 | 48 | 64 | 96 | 128): how many cells the box has each way: more shows finer splashes, and needs more points and more substeps
- pressure = "squeeze" (one of squeeze | solve) [only when body is liquid]: how the water pushes back. "squeeze" remembers how much every point was pushed together, as a push that travels from cell to cell, and needs about four "substeps" to hold. "solve" works out the push in all cells together, so that no water piles up: it holds with one substep, so set "substeps" to 1 and it costs about a quarter. It comes to rest as still as "squeeze", sloshes a little longer, does not take "stiff" and pulls drops together less ("cohesion")
- points = "65536" (one of 65536 | 262144 | 1048576): the most points it holds: what comes in past that is left out. More points show finer drops and thinner sheets, and cost as much more; give them more cells too ("resolution"), about one for every four points of water
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in (7, the recipes and the smallest first)
- example "Slime: goop on the points of a fluid"
- example "Poured photo: a photo of a heron as a thick sheet of liquid that stands on the floor, sags and spreads out, the picture stretching and folding with it, on lavender"
- example "Marbled pour: a word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer"
- example "Water: clear water that splashes into a blue dish, with the light it bends"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
