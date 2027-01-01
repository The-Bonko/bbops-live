# splatin: Splat In
Shelf: Points

A Gaussian splat capture from outside (a .ply, .splat or .spz file you choose, or an address), as points: every splat a point with its place, colour and size, and also how it is stretched and turned in space. Draw them with a Render Points with the shape "splat" and the blend "sorted", through a Camera. Every node for points works on them: a Point Blend between two captures is a morph. On Desktop and Render the colour also changes with the side you look from, as it does in the capture (where the file has it). It is tidied when it is read: loose specks far away are left out, and the capture stands in the middle, as large as "size". The rows run along a curve through space, so the rows of two captures that are blended go to nearby places. A chosen file stays in this browser, as a film does.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- src = "" (text): the address of a .ply (as Gaussian splatting writes it), a .splat or a .spz, or choose a file
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- size = 60 (1 to 400): how large the capture is: across most of it, in % of the canvas height
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- points = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many splats at most. A capture with more is thinned evenly, one with fewer leaves rows empty. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576
- keep = "tidy" (one of tidy | everything): "tidy" leaves out splats you can hardly see and loose specks far from the rest, as a capture has around it; "everything" keeps them all

## Used in (3, the recipes and the smallest first)
- recipe "A splat capture that turns into another"
- example "Splats: a capture that becomes a word"
- example "Splats: a glazed ring blown to dust"
