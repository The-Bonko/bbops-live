# bodytracker: Body Tracker
Shelf: Input

Finds people in a picture: their joints as points, and "mask" is 1 where somebody stands, so a person can be cut out, pushed into smoke or put in front of type. Wire "points" into Render Lines for the skeleton. "pos" is the middle of the body, "head", "left" and "right" are the nose and the two wrists (left and right as you see them in the picture), "arms" is 1 with both hands above the head and "lean" says in degrees how far the body leans to the right. The model (MediaPipe, as in BB Body Track) runs on this computer: no picture leaves it. It is downloaded once, after you press the button below. It works on WebGPU and WebGL2. Live the points are of the newest picture it has looked at, so they come a moment later than the picture; a render waits for every picture.

## In
- source (color): the picture to look at: a Camera In, a Film In, an Image or anything else
- the sliders edge, size, depth, as "p:<name>"

## Out
- points (points)
- mask (mono) "mask"
- pos (vector)
- head (vector)
- left (vector)
- right (vector)
- arms (value)
- lean (value)
- size (value)
- seen (value)

## Sliders (name = start value, range)
- points = "bones" (one of bones | joints | ends): "bones" gives the joints in the order of the lines of a body, for Render Lines (a joint where lines meet comes more than once); "joints" gives each of the 33 once; "ends" the nose, the wrists and the ankles. Each point knows its "joint" (0 is the nose, 11 and 12 the shoulders, 15 and 16 the wrists, 23 and 24 the hips, 27 and 28 the ankles) and its "body"
- many = "1" (one of 1 | 2 | 3 | 4): how many people it looks for; more than one takes longer. The first is the one furthest to the left. The mask is of all of them together
- which = 1 (1 to 4) [takes no wire]: which body the numbers are about (every output but "points")
- edge = 0.4 (0.01 to 1): how soft the edge of the mask is: low is a hard outline
- quality = "normal" (one of small | normal | large): how large the picture is that the model sees: 320, 640 or 960 pixels on its longest side. Larger finds what is further away and takes longer
- rate = 30 (1 to 60) [takes no wire]: how many times per second it looks at most, live. A render looks at every picture
- smooth = 0.3 (0 to 1) [takes no wire]: takes the trembling out: what stands still comes to rest, and what moves fast hardly lags behind. 0 is what the model says
- hold = 0.1 (0 to 2) [takes no wire]: how long something stays where it was when the model loses it, in seconds, so it does not flicker
- size = 4 (0 to 200): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of the points, and of the lines a Render Lines draws through them
- depth = 1 (0 to 5): how deep the points lie, for a Camera: 1 is as the model sees it, 0 is flat

## Used in (2, the recipes and the smallest first)
- recipe "You, in front of the words"
- recipe "A skeleton of light"
