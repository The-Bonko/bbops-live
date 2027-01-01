# mirror: Mirror
Shelf: Filter

Mirrors the input across a line, or repeats it side by side ("tile"). "x" shows the right side mirrored onto the left, "y" the lower side onto the upper, "both" does both. "flip" mirrors the other way round. "kaleido" cuts the picture in wedges around the point x, y and mirrors every wedge onto the next, as in a kaleidoscope.

## In
- source (any): what to mirror
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>", but spin

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "x" (one of x | y | both | tile | kaleido): mirror left and right, up and down, both, or repeat it side by side
- x = 50 (0 to 100): the mirror line, in % of the canvas width
- y = 50 (0 to 100): the mirror line, in % of the canvas height
- flip = "no" (one of no | yes): mirror the other side
- count = 3 (1 to 16): tile: how many times it is repeated across the canvas
- segments = 6 (1 to 48) [only when mode is kaleido]: kaleido: how many mirrors around the point: 6 gives twelve wedges, six of them mirrored
- spin = 0 (-180 to 180) [takes no wire] [only when mode is kaleido]: kaleido: turns the mirrors around the point, in degrees. A key or a Drive on it turns the kaleidoscope

## Used in (2, the recipes and the smallest first)
- recipe "Kaleidoscope"
- recipe "An ink trail"
