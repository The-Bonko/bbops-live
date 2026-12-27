# surfaceflow: Surface Flow
Shelf: Volume

What "from" makes wet runs down over the surface of a shape, in streaks, and dries: rust streaks under edges, rain down a statue, paint that drips. It runs on with the time; on a flat top nothing runs. With "speed" 0 it only remembers what was put there, so points that walk (Surface Walk, through Points to Volume into "source") leave a trail. Put a Volume Surface behind it and wire its "layer" into a Blend or into "roughMap" of a Surface. The tab Box: its cells lie in a box around the shape.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- volume (volume): the shape it lies on: a Mesh In, a Shape 3D, an Extrude, a Volume Combine
- source (volume): for "from: source": where it starts, inside this volume (a Shape 3D, Points to Volume of points that walk)
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- speed = 120 (0 to 2000): how fast it runs down a wall, in pixels a second; slower on a gentle slope
- length = 250 (1 to 4000): how far a streak reaches below where it starts, in pixels
- vary = 0.6 (0 to 1): how much the streaks differ in length from each other
- lanes = 10 (1 to 400): how wide the streaks that differ are, in pixels
- dry = 0 (0 to 120): in how many seconds what is wet dries up; 0 never
- from = "top" (one of layer | top | edges | hollows | spots | source | everywhere): where it starts: "layer" is what comes in (behind another surface node), "top" what faces up, "edges" the ridges, "hollows" the corners and cracks, "spots" a noise in space, "source" inside the volume wired into "source", "everywhere" all of the surface
- slope = 50 (0 to 180): for "top": how steep the surface may be, in degrees: at 0 only what lies flat, at 90 up to upright walls
- rim = 6 (0.5 to 200): for "edges": how far an edge reaches onto the sides next to it, in pixels
- reach = 40 (1 to 600): for "hollows": how far around it looks for something in the way, in pixels
- breakup = 0 (0 to 1): breaks the start up into spots (the tab Spots): at 1 it only starts where a spot is
- cover = 0.35 (0 to 1): how much of the surface the spots cover
- scale = 40 (1 to 2000): how large the spots are, in pixels
- seed = 0 (0 to 1000): another throw of the spots
- resolution = "target" (one of target | 64 | 96 | 128 | 192 | 256): how many cells the box has each way. "target" follows the target of the project: Web 128, Desktop 192, Render 256. A cell is the finest a streak can be; twice as many is eight times the work
- box = "fit" (one of fit | by hand): "fit" puts the box around the shape that comes in, every picture: what lies a canvas-width and a half around the middle of the canvas. "by hand": the box below. A shape that goes on and on (a floor) makes the box as big as that space: weather the object, not the floor
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it
