# slope: Slope
Shelf: Filter

The direction in which a field rises (x, y), per 100 pixels. "curl" turns that a quarter: a flow that goes around the hills instead of up.

## In
- source (mono): the heights
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (vector) "direction"

## Sliders (name = start value, range)
- mode = "gradient" (one of gradient | curl): "gradient" points up the hill, "curl" goes around it
- reach = 6 (1 to 60): how far apart it compares
- gain = 1 (0 to 500): strength
- kept = "off" (one of off | full | fine): off reads the input four times at every pixel, so a long chain in front is worked out four times. "full" keeps it once in a grid of the canvas first (much quicker to build and run, a little softer); "fine" keeps it twice as sharp (four times the memory)

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "Slope blur"
