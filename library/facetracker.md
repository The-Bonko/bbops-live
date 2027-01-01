# facetracker: Face Tracker
Shelf: Input

Finds faces in a picture and gives their places as points. Wire "points" into Render Lines for the outline, the eyes and the mouth, or set "points" to all for the 478 places of the whole face. "mouth", "smile", "blink" and "brows" run from 0 to 1, "turn", "tilt" and "roll" say in degrees how the head is held in the picture (turn: the nose to the right, tilt: the chin up, roll: clockwise), and "pos" is the tip of the nose. The model (MediaPipe, as in BB Body Track) runs on this computer: no picture leaves it. It is downloaded once, after you press the button below. It works on WebGPU and WebGL2. Live the points are of the newest picture it has looked at, so they come a moment later than the picture; a render waits for every picture.

## In
- source (color): the picture to look at: a Camera In, a Film In, an Image or anything else
- the sliders size, depth, as "p:<name>"

## Out
- points (points)
- pos (vector)
- mouth (value)
- smile (value)
- blink (value)
- brows (value)
- turn (value)
- tilt (value)
- roll (value)
- expression (value)
- size (value)
- seen (value)

## Sliders (name = start value, range)
- points = "contours" (one of contours | all | key points): "contours" gives the points of the outline, lips, eyes, eyebrows, irises and nose in the order of their lines, for Render Lines; "all" gives the 478 places; "key points" the 17 that say most. Each point knows its "joint" (the number of its place) and its "face"
- many = "1" (one of 1 | 2 | 3 | 4): how many faces it looks for; more than one takes longer. The first is the one furthest to the left
- which = 1 (1 to 4) [takes no wire]: which face the numbers are about (every output but "points")
- expression = "jawOpen" (one of browDownLeft | browDownRight | browInnerUp | browOuterUpLeft | browOuterUpRight | cheekPuff | cheekSquintLeft | cheekSquintRight | eyeBlinkLeft | eyeBlinkRight | eyeLookDownLeft | eyeLookDownRight | eyeLookInLeft | eyeLookInRight | eyeLookOutLeft | eyeLookOutRight | eyeLookUpLeft | eyeLookUpRight | eyeSquintLeft | eyeSquintRight | eyeWideLeft | eyeWideRight | jawForward | jawLeft | jawOpen | jawRight | mouthClose | mouthDimpleLeft | mouthDimpleRight | mouthFrownLeft | mouthFrownRight | mouthFunnel | mouthLeft | mouthLowerDownLeft | mouthLowerDownRight | mouthPressLeft | mouthPressRight | mouthPucker | mouthRight | mouthRollLower | mouthRollUpper | mouthShrugLower | mouthShrugUpper | mouthSmileLeft | mouthSmileRight | mouthStretchLeft | mouthStretchRight | mouthUpperUpLeft | mouthUpperUpRight | noseSneerLeft | noseSneerRight): which of the 51 parts of an expression the output "expression" gives, from 0 to 1
- quality = "normal" (one of small | normal | large): how large the picture is that the model sees: 320, 640 or 960 pixels on its longest side. Larger finds what is further away and takes longer
- rate = 30 (1 to 60) [takes no wire]: how many times per second it looks at most, live. A render looks at every picture
- smooth = 0.3 (0 to 1) [takes no wire]: takes the trembling out: what stands still comes to rest, and what moves fast hardly lags behind. 0 is what the model says
- hold = 0.1 (0 to 2) [takes no wire]: how long something stays where it was when the model loses it, in seconds, so it does not flicker
- size = 2 (0 to 200): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of the points, and of the lines a Render Lines draws through them
- depth = 1 (0 to 5): how deep the points lie, for a Camera: 1 is as the model sees it, 0 is flat

## Used in (3, the recipes and the smallest first)
- example "Face Tracker: lines of light on your face, brighter when you open your mouth"
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
