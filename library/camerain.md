# camerain: Camera In
Shelf: Generate

What the camera of this computer or phone sees, live. The browser asks for permission first; until then, and without a camera, the node gives nothing. The picture stays on this computer. It is live, so it does not scrub, and a render has no camera: use a Film In there. For the camera you look through in 3D, use Camera.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (color)
- mask (mono) "mask"

## Sliders (name = start value, range)
- facing = "front" (one of front | back): on a phone: the camera that looks at you, or the one at the back
- mirror = "on" (one of on | off): left and right swapped, as in a mirror
- size = "720" (one of 480 | 720 | 1080): how many rows of pixels to ask the camera for; it gives what comes closest
- fit = "cover" (one of cover | contain | stretch): "cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- scale = 1 (0.05 to 5): 2 is twice as large
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit

## Used in (12, the recipes and the smallest first)
- recipe "Time that smears"
- recipe "Paint with your hand in front of the camera"
- recipe "You, in front of the words"
- recipe "A skeleton of light"
- recipe "Datamosh"
- example "Live Depth: a new lamp in the picture of your camera"
- example "Face Tracker: lines of light on your face, brighter when you open your mouth"
- example "Live Depth: the picture of your camera as points in space"
- example "Hand Tracker: a light that you hold between your fingers"
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
