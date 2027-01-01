# cameraview: Camera
Shelf: Points

A camera to look through, apart from the points: wire it into the "camera" input of a Render Points. "orbit" turns around the middle of the canvas; "free" is a camera you sit in (drag the handles on the canvas, or fly with the arrow keys; Alt + drag in the picture too). What is nearer is larger. Without a camera you look straight from the front, and depth (z) does not show.

## In
- nothing
- every slider with a number, as "p:<name>", but sense, pace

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
- ortho = "off" (one of off | on): for "free": no vanishing point, far is as large as near (a flat view from the front, the top or the side); "zoom" says how large. The view camera of the studio uses it
- hand = "off" (one of off | orbit | fly | walk): what a visitor can do with the camera, with the mouse, fingers and keys. "orbit": a drag turns the world around the middle, the wheel and two fingers come nearer. "fly": a drag looks around, the wheel, two fingers, W A S D and the arrow keys move along where it looks (Shift is faster); it sets "mode" to free. "walk": as fly, at the height it stands. The camera's own numbers are where it starts
- sense = 1 (0 to 5) [takes no wire] [only when hand is orbit or fly or walk]: for a hand: how far a drag turns; 1 turns half around for a drag over the whole canvas
- pace = 60 (0 to 1000) [takes no wire] [only when hand is orbit or fly or walk]: for fly and walk: how fast it moves, in % of the canvas height per second (the wheel: per screen it scrolls)
- wheel = "zoom" (one of zoom | distance) [only when hand is orbit]: for orbit: what the wheel and two fingers change. "zoom" makes the picture larger, the perspective stays; "distance" brings the camera nearer, so what is near grows faster than what is far, as when you walk up to it
- pan = "off" (one of off | on) [only when hand is orbit]: for orbit: "on" lets a drag with Shift move the camera sideways with the picture; it then turns around that place instead of the middle (its pivot)
- pivotx = 0 (-1000 to 1000) [only when pan is on]: for orbit with pan: the point it turns around, to the right of the middle, in % of the canvas height (where a visitor starts)
- pivoty = 0 (-1000 to 1000) [only when pan is on]: for orbit with pan: the point it turns around, above the middle
- pivotz = 0 (-1000 to 1000) [only when pan is on]: for orbit with pan: the point it turns around, towards you from the canvas

## Used in (87, the recipes and the smallest first)
- recipe "A soft 3D shape on a floor"
- recipe "Dents on one side only"
- recipe "A stone that is broken at one end"
- recipe "Type around a cylinder"
- recipe "Type on a ribbon in space"
- recipe "Letters on a helix in space"
- recipe "Real letters round a drum"
- recipe "A bottle from its outline"
- recipe "Lines that flow"
- recipe "A landscape of points"
- recipe "A splat capture that turns into another"
- recipe "A slow ring of glowing points in 3D"
- and 75 more
