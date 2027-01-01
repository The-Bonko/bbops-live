# handtracker: Hand Tracker
Shelf: Input

Finds hands in a picture and gives their joints as points. Wire "points" into Render Lines for the bones and into Render Points for the joints. A pinch of thumb and index finger works as a mouse button in the air: "pos" is where it is, "down" is 1 while they touch, and "click" and "release" go into a Toggle or a Counter. The model (MediaPipe, as in BB Body Track) runs on this computer: no picture leaves it. It is downloaded once, after you press the button below. It works on WebGPU and WebGL2. Live the points are of the newest picture it has looked at, so they come a moment later than the picture; a render waits for every picture.

## In
- source (color): the picture to look at: a Camera In, a Film In, an Image or anything else
- the sliders size, depth, as "p:<name>"

## Out
- points (points)
- pos (vector)
- tip (vector)
- down (value)
- click (value) "event"
- release (value) "event"
- open (value)
- fingers (value)
- seen (value)

## Sliders (name = start value, range)
- points = "bones" (one of bones | joints | fingertips): "bones" gives the joints in the order of the lines of a hand, for Render Lines (a joint where lines meet comes more than once); "joints" gives each of the 21 once; "fingertips" the five tips, each with "stretched": 0 for a finger bent into the palm, 1 for one stretched out. Each point knows its "joint" (0 is the wrist, 4, 8, 12, 16 and 20 are the tips) and its "hand"
- bent = "paints" (one of paints | lifts) [only when points is fingertips]: for "fingertips": what a finger bent into the palm does. "lifts": a tip is only as large as its finger is stretched out, so a fist lifts every brush and one finger draws one line; "paints": every tip keeps its size
- many = "2" (one of 1 | 2 | 3 | 4): how many hands it looks for
- which = 1 (1 to 4) [takes no wire]: which hand the numbers are about (every output but "points")
- pinch = 0.3 (0.05 to 1) [takes no wire]: how near thumb and index finger have to be for a pinch, as a part of the palm. They let go a little further apart, so it does not flutter
- order = "by side" (one of by side | left to right): which hand is the first. "by side": the left hand is 1 and the right hand is 2, also when there is only one; "left to right" goes by their place in the picture
- swap = "off" (one of off | on): for "by side": trades left and right. It expects a picture as in a mirror, as Camera In gives it; turn this on for a film that is not mirrored
- quality = "normal" (one of small | normal | large): how large the picture is that the model sees: 320, 640 or 960 pixels on its longest side. Larger finds what is further away and takes longer
- rate = 30 (1 to 60) [takes no wire]: how many times per second it looks at most, live. A render looks at every picture
- smooth = 0.3 (0 to 1) [takes no wire]: takes the trembling out: what stands still comes to rest, and what moves fast hardly lags behind. 0 is what the model says
- hold = 0.1 (0 to 2) [takes no wire]: how long something stays where it was when the model loses it, in seconds, so it does not flicker
- size = 4 (0 to 200): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of the points, and of the lines a Render Lines draws through them
- depth = 1 (0 to 5): how deep the points lie, for a Camera: 1 is as the model sees it, 0 is flat

## Used in (4, the recipes and the smallest first)
- recipe "Paint with your hand in front of the camera"
- example "Hand Tracker: a light that you hold between your fingers"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
