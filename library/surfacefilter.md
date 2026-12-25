# surfacefilter: Surface Filter
Shelf: Volume

Blurs, grows or shrinks a mask over the surface of a shape, in space: it follows the shape round its edges and never bleeds through a thin wall. By itself it starts from "from" (the top, the edges, spots); behind another surface node it takes what that one made ("from: layer"). Put a Volume Surface behind it and wire its "layer" into a Blend or into "roughMap" of a Surface. The tab Box: its cells lie in a box around the shape.

## In
- volume (volume): the shape it lies on: a Mesh In, a Shape 3D, an Extrude, a Volume Combine
- source (volume): for "from: source": where it starts, inside this volume (a Shape 3D, Points to Volume of points that walk)
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- mode = "blur" (one of blur | grow | shrink): "blur" softens, "grow" spreads what is white, "shrink" eats it back
- radius = 8 (0 to 200): how far it reaches over the surface, in pixels
- from = "layer" (one of layer | top | edges | hollows | spots | source | everywhere): where it starts: "layer" is what comes in (behind another surface node), "top" what faces up, "edges" the ridges, "hollows" the corners and cracks, "spots" a noise in space, "source" inside the volume wired into "source", "everywhere" all of the surface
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
