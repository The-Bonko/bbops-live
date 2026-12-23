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
- grid = "half" (one of full | half | quarter): for "distance" only: how fine it is worked out

## Used in
- recipe "Words around a blob"
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
