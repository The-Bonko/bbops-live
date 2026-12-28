# sharpedge: Sharp Edge
Shelf: Filter

Cuts a soft mask at a level, with an edge one pixel of the screen wide: where it is above "level" it is 1, below it 0. A soft mask from a Trail, a Cache or a simulation (read "smooth") becomes as sharp as the screen again, at any size. "soft" widens the edge by that many pixels.

## In
- source (mono) "mask": the soft mask to cut
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (mono)

## Sliders (name = start value, range)
- level = 0.5 (0 to 1): where it cuts: above this is inside
- soft = 0 (0 to 50): how many pixels wider the edge is than one

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}
