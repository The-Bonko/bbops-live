# edge: Edge Detect
Shelf: Filter

Finds edges: 0 where the input is flat, bright where it changes quickly. A picture is first made a number (its brightness).

## In
- source (mono): where to look for edges
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (mono)

## Sliders (name = start value, range)
- reach = 2 (0.5 to 40): how far apart it compares: wider finds thicker edges
- strength = 1 (0 to 20): how bright the edges are
- kept = "off" (one of off | full | fine): off reads the input eight times at every pixel, so a long chain in front is worked out eight times. "full" keeps it once in a grid of the canvas first (much quicker to build and run, a little softer); "fine" keeps it twice as sharp (four times the memory)

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "Outlines"
