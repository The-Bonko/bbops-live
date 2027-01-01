# effector: Point Effector
Shelf: Points

Changes points with pictures: each point reads the inputs at its own place. "move" pushes it aside, "lift" pushes it along a direction, "size" makes it larger or smaller and "colour" colours it. An input with nothing wired in does nothing. "along" says which way "lift" pushes: "depth" towards you (for a Camera), "normal" the way the point faces outwards (a Point Pattern in space and Points on Edge give that, a Point Normal makes it), "velocity" the way it moves, "from a place" away from a place, "direction" a way of your own. "read at" picks where the pictures are read: at the point, or at its home (where it was made), so the picture does not slide under a point that moves.

## In
- points (points): the points to change
- move (vector) "direction": a direction (x, y), for example the "flow" of a Noise
- lift (mono): how far along "along" (towards the viewer, unless you choose another way): 0 stays, 1 goes "height" far
- size (mono): the size of a point: 0 is gone, 1 leaves it
- colour (color): the colour of a point
- mask (mono): where the node works, read at the same place as the pictures: 1 is fully, 0 leaves the point as it was
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- amount = 40 (0 to 400): for "move": how far, in "unit", for a direction of length 1
- height = 120 (-600 to 600): for "lift": how far forward, in "unit", where the input is 1
- unit = "pixels" (one of pixels | own size | % of canvas): what "amount" and "height" counts in: pixels, parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), or % of the canvas height (the same picture at any resolution)
- scale = 1 (0 to 1): for "size": how much the input counts
- tint = 1 (0 to 1): for "colour": how much the input counts
- colourway = "multiply" (one of multiply | replace | switch): for "colour": "multiply" colours the point through the picture, so a dark point stays dark (ink times red is ink). "replace" puts the colour of the picture in its place, as far as the picture covers it, times "tint". "switch" never mixes: a point takes the colour of the picture whole where it covers more than half, and keeps its own elsewhere; a "mask" then switches too
- along = "depth" (one of depth | normal | velocity | from a place | direction): which way "lift" pushes a point
- readat = "place" (one of place | home): where a point reads the pictures: where it is now, or at its home (where it was made or born)
- fx = 50 (0 to 100): for "from a place": the place, in % of the canvas width
- fy = 50 (0 to 100): for "from a place": the place, in % of the canvas height
- fz = 0 (-300 to 300): for "from a place": how far towards you the place lies, in % of the canvas height
- dx = 0 (-1 to 1): for "direction": to the right
- dy = -1 (-1 to 1): for "direction": downwards (-1 is up)
- dz = 0 (-1 to 1): for "direction": towards you

## Used in (5, the recipes and the smallest first)
- recipe "Letters pushed by the mouse"
- recipe "A grid that makes way for the mouse"
- recipe "Letters that grow near the mouse"
- example "The music as a landscape of lines"
- example "Points with memory: a picture that lets go"
