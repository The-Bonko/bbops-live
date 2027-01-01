# vectorblur: Vector Blur
Shelf: Filter

Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open. The flow is the "motion" of a Render Points, the "flow" of an Optical Flow (a film or a camera) or of a Camera Motion (a 3D scene while the camera moves). What stands still stays as it is. How far it reaches is the "shutter" of the Output times the one here. Points can smear themselves: streaks "blur" on a Render Points is sharper. With "path" on "stream" it is no motion blur but a brush: every place is smeared along the way the flow runs, round its bends, over "length". Then only the direction of the flow counts: an Edge Flow of a photo gives strokes along its lines.

## In
- source (color): the picture to smear
- flow (vector): how fast every place moves, in pixels a second
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- shutter = 1 (0 to 16): times the shutter of the Output: 1 is what a camera would give, more draws it out further
- most = 96 (1 to 400): the longest smear, in pixels
- samples = "16" (one of 8 | 16 | 32): how many places along the way it reads: more is smoother on a long smear and asks more of the video card
- path = "straight" (one of straight | stream): "straight" smears every place along a straight line, as far as it moves while the shutter is open: motion blur. "stream" follows the flow round its bends, to both sides, over "length", whatever its speed: brush strokes, and a way to see a flow
- length = 60 (1 to 600) [only when path is stream]: for "stream": how long a stroke is, in pixels

## Used in (3, the recipes and the smallest first)
- recipe "Brush strokes along a photo"
- recipe "Slope blur"
- example "Motion blur: a camera that sweeps past"
