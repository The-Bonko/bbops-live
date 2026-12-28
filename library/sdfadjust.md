# sdfadjust: SDF Adjust
Shelf: Adjust

Changes a distance field: "offset" grows (above 0) or shrinks (below 0) the shape, "shell" keeps only an outline of "thickness", "invert" swaps inside and outside.

## In
- source (mono) "distance": a distance, in pixels
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (mono) "distance"

## Sliders (name = start value, range)
- mode = "offset" (one of offset | shell | invert): move the edge, keep only an outline, or swap inside and outside
- offset = 20 (-300 to 300): offset: pixels to grow (shrink when negative)
- thickness = 20 (0 to 300): shell: the width of the outline, in pixels

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}
