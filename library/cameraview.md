# cameraview: Camera
Shelf: Points

A camera to look through, apart from the points: wire it into the "camera" input of a Render Points. "orbit" turns around the middle of the canvas; "free" is a camera you sit in (drag the handles on the canvas, or fly with the arrow keys; Alt + drag in the picture too). What is nearer is larger. Without a camera you look straight from the front, and depth (z) does not show.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (camera)

## Sliders (name = start value, range)
- mode = "orbit" (one of orbit | free): "orbit" turns around the middle of the canvas, "free" stands at its own place and looks around from there
- turn = 30 (-180 to 180): around the upright axis, in degrees (wire a Time into it to keep turning); with "free": looking to the right
- tilt = 20 (-90 to 90): looking from below (above 0) or from above (under 0), in degrees
- roll = 0 (-180 to 180): turning the picture itself, in degrees
- distance = 200 (20 to 2000): how far away the camera stands, in % of the canvas height: near gives strong perspective
- zoom = 1 (0.05 to 10): larger or smaller, without changing the perspective
- fog = 0.5 (0 to 1): how much points that are far away fade
- projection = "perspective" (one of perspective | flat): "flat" has no vanishing point: far is as large as near (for "orbit")
- right = 0 (-1000 to 1000): for "free": where the camera stands, to the right of the middle, in % of the canvas height
- up = 0 (-1000 to 1000): for "free": how high the camera stands above the middle
- back = 200 (-1000 to 1000): for "free": how far the camera stands in front of the canvas (towards you)
- lens = 200 (20 to 1000): for "free": a long lens (high) flattens, a short lens (low) is a wide angle

## Used in
- recipe "Solid letters in 3D"
- recipe "A flock of points"
- recipe "Lines that flow"
- recipe "A landscape of points"
- recipe "A splat capture that turns into another"
- example "Rays: a gold ring in a photo studio"
- example "Displace: a ball becomes a rock, in three steps"
- example "Mesh In: a model of your own in the light"
- example "Weathering: iron letters that rust while you look"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
