# screenao: Screen AO
Shelf: Light

Darkens the folds, seams and corners of a picture with a depth, from that depth alone: no rays and no world, so it is cheap and calm at once. Wire the picture into source and its depth (of a Render Mesh, a Render Points or a Shade) into depth. It gives the picture darkened, and the darkness alone as "ao" (white is open), for a Blend, a Ramp or an ink look.

## In
- source (color): the picture to darken: a Shade, a Render Mesh, anything with the same depth
- depth (mono): how far the surface is from the camera, in pixels: the depth of a Render Mesh, a Render Points or a Shade
- every slider with a number, as "p:<name>"

## Out
- out (color)
- ao (mono) "ao"

## Sliders (name = start value, range)
- strength = 1 (0 to 4): how dark the folds get: 0 is none, 1 as it is, more is darker
- reach = 24 (1 to 400): how far around a pixel it looks for what stands up beside it, in pixels: low darkens only the seams, high whole corners

## Used in (1, the recipes and the smallest first)
- example "Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone"
