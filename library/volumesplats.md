# volumesplats: Volume to Splats
Shelf: Points

The skin of a volume as small opaque discs (splats): wherever the skin passes a cell of a box, one disc lies on it, facing the way the skin faces, with the colour of the volume there. They are made only when the volume or a slider here changes, not in every picture, so a Model, a Sculpt or a Shape 3D that stands still costs only its drawing: a Render Points with the shape "splat" and the blend "nearest", through a Camera, into a Shade. Glass, smoke and edges as sharp as a pixel stay with the Volume Surface. "detail" is how many cells across the box: more is finer and costs more when the shape changes.

## In
- volume (volume): the volume: a Model, a Sculpt, a Shape 3D, a Volume Combine, any volume
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- detail = "target" (one of target | 64 | 96 | 128 | 160 | 192 | 256): how many cells across the longest side of the box. "target" follows the target of the project: Web 128, Desktop 192, Render 256. Twice as fine is four times as many splats and eight times the asks when the shape changes
- points = "target" (one of target | 16384 | 65536 | 262144 | 1048576): room for how many splats at most; a skin with more cells is thinned evenly (it gets holes). "target": Web 65536, Desktop 262144, Render 1048576
- size = 1.1 (0.3 to 4): the radius of a disc, in cells of the box: a little more than 1 closes the skin
- colours = "volume" (one of volume | own): "volume": the colour of the volume there (white without one), "own": "colour" for all
- colour = [1,1,1] (a list of 3): for "own": the colour of every splat; for "volume": times this
- x = 50 (-100 to 200): the middle of the box the skin is looked for in, in % of the width of the canvas
- y = 50 (-100 to 200): its middle, in % of the height
- z = 0 (-200 to 200): how far towards you, in % of the height
- width = 100 (1 to 400): how wide the box is, in % of the canvas height. The cells are as large as the longest side divided by "detail": a box as small as the shape gives the finest skin
- height = 100 (1 to 400): how tall
- depth = 100 (1 to 400): how deep

## Used in (1, the recipes and the smallest first)
- example "Figure as splats: a modelled figure drawn by a ray through every pixel, or as discs on its skin"
