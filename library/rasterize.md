# rasterize: Rasterize
Shelf: Curves

Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them. "out" is the picture with its colours, "mask" is where it is, "distance" is how far every place is from the edge, in pixels, negative inside. Do moving and scaling before this node: curves stay sharp, a picture does not.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>"

## Out
- out (color)
- mask (mono) "mask"
- distance (mono) "distance"

## Sliders (name = start value, range)
- grid = "half" (one of full | half | quarter): for "distance" and "feather": how fine the distance to the edge is worked out
- edge = "sharp" (one of sharp | feather | feather each): "sharp" draws the edge as it is. "feather" makes the outline of all shapes together soft, from the distance to the path itself, not by blurring the picture: as wide as you like for the same cost, half covered on the edge, and the colours of the shapes stay theirs to the end; where two shapes touch, that line stays sharp, and "mask" stays the sharp shape. "feather each" makes every shape soft by itself, also where it lies over another one, as the Rive Renderer does: a Gaussian of each shape, drawn on the canvas, so a wide feather over many shapes costs more. "mask" is soft too
- feather = 12 (0 to 300) [only when edge is feather or feather each]: feather: how soft the edge is, in pixels. On a straight edge it is the same as a Blur with this radius; thin lines and points stay brighter than under a Blur

## Used in
- recipe "Words around a blob"
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
- example "Curves: soft edges that are worked out from the path, not blurred"
