# warp: Warp
Shelf: Filter

Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.

## In
- source (any): what to push aside
- by (vector) "direction": a direction (x, y), for example from Slope
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- amount = 40 (0 to 400): how far, in pixels, for a direction of length 1. A field wired into it is read at every pixel: a Falloff pushes only where it counts

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (6, the recipes and the smallest first)
- recipe "Text that wobbles"
- recipe "Marble"
- recipe "Datamosh"
- example "HTML: a poster of your own HTML that melts under the pointer"
- example "Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow"
- example "Marbling: drops of ink that push each other into rings, combed by hand"
