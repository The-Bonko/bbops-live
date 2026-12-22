# volumeslice: Volume Slice
Shelf: Volume

A flat cut through a volume, as a picture: "out" is 1 inside the volume, "distance" is how far every place of the cut is from the surface, in pixels, negative inside. Move "z" to walk through the volume.

## In
- volume (volume): the volume to cut
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- distance (mono) "distance"

## Sliders (name = start value, range)
- z = 0 (-400 to 400): where the cut lies, in % of the canvas height: 0 is the canvas itself, above 0 is towards you
- edge = 1 (0.5 to 200): softness of the edge of "out", in pixels
