# cornerpin: Corner Pin
Shelf: Filter

Puts a picture in perspective, with its corners on four points: a poster on a wall, a screen in a film. Drag the corners, or wire in the points of a Point Tracker with four points, clicked from the top left with the clock. The picture then fades when a point is lost. "flatten" does the opposite: what lies between the four points fills the canvas, seen from straight ahead.

## In
- source (any): the picture that goes on the four points
- points (points): the first four points are the corners: top left, top right, bottom right, bottom left. Without it the corners below
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- way = "onto the points" (one of onto the points | flatten): "onto the points" puts the picture on them, "flatten" makes what lies between them fill the canvas
- width = 100 (1 to 100): how much of the canvas goes on the points, around its middle, in % of its width. Lower for a picture that does not fill the canvas
- height = 100 (1 to 100): the same for its height
- smooth = "on" (one of on | off): "on" looks at four places for every pixel, so a picture that becomes small stays calm. "off" is faster
- x1 = 25 (-100 to 200): the top left corner, in % of the canvas width
- y1 = 25 (-100 to 200): the top left corner, in % of the canvas height
- x2 = 75 (-100 to 200): the top right corner, in % of the canvas width
- y2 = 25 (-100 to 200): the top right corner, in % of the canvas height
- x3 = 75 (-100 to 200): the bottom right corner, in % of the canvas width
- y3 = 75 (-100 to 200): the bottom right corner, in % of the canvas height
- x4 = 25 (-100 to 200): the bottom left corner, in % of the canvas width
- y4 = 75 (-100 to 200): the bottom left corner, in % of the canvas height

## Used in (1, the recipes and the smallest first)
- example "Point Tracker and Corner Pin: a poster that sticks to a wall that moves"
