# monosdf: Mono to SDF
Shelf: Filter

The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside. It works it out afresh every picture in a few steps (jump flooding) at a resolution of its own: choose half or quarter for a large canvas. With "edge" on cells the edge is as sharp as the grid, so it has steps, and a quarter grid gives rough ones; on smooth it runs between the cells.

## In
- source (mono) "mask": the shape: above "threshold" is inside
- colour (color): for the output "colour": the colours of the shape, that it carries out to every place around it
- every slider with a number, as "p:<name>"

## Out
- out (mono) "distance"
- colour (color)

## Sliders (name = start value, range)
- threshold = 0.5 (0 to 1): above this value is inside the shape
- grid = "half" (one of fine | full | half | quarter): the resolution it works at; "fine" is twice as fine as the grid of the canvas (four times the work)
- edge = "cells" (one of cells | smooth): for a mask: how its edge runs. "smooth" follows it between the cells, so round letters have no steps and no lines on their sides; "cells" goes from cell to cell, as older graphs do

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"edge":"smooth"}

## Used in (8, the recipes and the smallest first)
- recipe "Colour that spreads from shapes"
- recipe "Bevel"
- recipe "Wandering spots"
- recipe "Solid letters in 3D"
- recipe "Sparks that light a word"
- recipe "One solid, two letters"
- example "Letters packed with circles that just touch"
- example "Letters full of balls: they bump into each other"
