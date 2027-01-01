# pointspheres: Point Spheres
Shelf: Volume

Every point becomes a ball, as a solid: exact and sharp at any distance, and thousands cost about what a few do. Each ball is as large as its point ("scale" times its size, at most "largest") and has the colour of its point. Behind it a Volume Surface (its "rays" on exact works out where a ray meets a ball) and a Shade; join it in a Volume Combine on union with a Shape 3D as the floor or as a lamp, and at target Render the balls are of glass or metal for the paths of light. Only points inside the box (tab Box) are drawn. Keep "largest" close to the size of the balls: space is cut into cells of twice that size, and a cell holds the eight balls that reach into it first, so balls much smaller than "largest", or balls that lie through each other in heaps, can go missing. A Points to Volume melts points together instead.

## In
- points (points): the points: each becomes a ball of its size, in its colour
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- scale = 1 (0.05 to 20): how large a ball is against the size of its point
- largest = 24 (1 to 400): the radius of the largest ball, in pixels: a larger point is cut down to it. Space is cut into cells of twice this, so set it close to what the balls really are: much too large and a cell is full after eight balls, much too small and the balls stay small
- tint = "points" (one of points | one): "points": every ball has the colour of its point. "one": they all have "color"
- colour = [0.8,0.8,0.8] (a list of 3) [only when tint is one]: for "one": the colour of every ball
- cells = "96" (one of 48 | 96 | 192): how many cells a ray may pass through the box before it gives up. More for a deep box of small balls; a ray that gives up leaves a hole far off
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front

## Used in (1, the recipes and the smallest first)
- example "Marbles: seven hundred balls of glass on the points of a Scatter, each one exact"
