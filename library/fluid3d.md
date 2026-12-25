# fluid3d: Fluid 3D
Shelf: Points

Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest. The points of "source" (a Point Pattern on "ball" or "random 3d") are the water as it starts. Wire a Fluid Surface behind it to see it as one liquid, or Render Points to see the points. With "body" on "jelly" it keeps the shape of its source and wobbles, as pudding. It stays inside a box (the tab Box), and solid shapes go into "world". It wants about four points or more for every cell the water fills: with fewer points choose a lower "resolution".

## In
- source (points): the water as it starts, filled with points (at most 65536, or more with "points" on the tab Solver). Points that only lie on a surface make a thin sheet
- world (volume): solid shapes the water flows around. One that moves pushes the water. Make them at least two cells thick (see "resolution"), or water leaks through
- every slider with a number, as "p:<name>", but firm, grip, melt, substeps, width, height, depth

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
- substeps = 4 (1 to 16) [takes no wire]: how many small steps are taken per frame of 1/60 s: more makes the water less springy and costs as much more
- calm = 5 (0 to 50): how quickly slow water comes to rest; fast water does not notice. 0 lets it slosh on for a long time
- stiff = 1 (0.1 to 1): how hard it is to squeeze the water: lower makes it springy, like jelly
- resolution = "48" (one of 24 | 32 | 48 | 64 | 96 | 128): how many cells the box has each way: more shows finer splashes, and needs more points and more substeps
- points = "65536" (one of 65536 | 262144 | 1048576): the most points it holds: what comes in past that is left out. More points show finer drops and thinner sheets, and cost as much more; give them more cells too ("resolution"), about one for every four points of water
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in
- example "Water: clear water that splashes into a blue dish, with the light it bends"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Slime: goop on the points of a fluid"
- example "Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer"
