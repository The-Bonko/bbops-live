# trace: Trace
Shelf: Curves

The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too. So a Text on Curve writes along the edge of a blob or of a person cut out of a film, a Curve Trim draws a logo from a PNG, and an SVG of it can be saved. It looks at a small copy of the picture ("detail"), and the curves are those of the picture it has seen last: while it plays they can be a picture behind, in a render they are exact. A soft edge gives a smoother outline than a hard one.

## In
- source (mono): the picture: its first channel is looked at, as of a mask
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- level = 0.5 (0.01 to 0.99): how bright a place has to be to lie inside
- detail = "normal" (one of small | normal | large): how large the copy is that it looks at: 160, 320 or 640 pixels on its longest side. More follows small shapes, and costs more
- smallest = 2 (0 to 100): outlines narrower than this are left out, in % of the canvas height: the specks
- most = 32 (1 to 512): how many outlines at most, the largest first
- simplify = 1 (0 to 50): how far the line may lie from the edge it found, in pixels: more gives fewer corners
- between = "smooth" (one of smooth | straight): the line from corner to corner
- colour = [1,1,1] (a list of 3): what the shapes are filled with (a Curve Style after this gives a line)

## Used in
- recipe "Words around a blob"
- example "A title with a round bevel and a tube cut through it, cooked as polygons"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
