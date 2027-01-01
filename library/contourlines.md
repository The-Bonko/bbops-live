# contourlines: Contour Lines
Shelf: Filter

Draws the lines of a map: where the field has a round value (every 0.1, say), a line with a width in pixels. Every few lines one is a thicker "major" line. "level" says which band a place is in, and "distance" how far the nearest line is: with a Ramp that fills the bands with colour, with a Falloff a glow along the lines.

## In
- source (mono): the field: a Noise, a Distance, a Shape, a depth
- every slider with a number, as "p:<name>"

## Out
- lines (mono) "mask"
- level (mono) "mask"
- distance (mono) "distance"

## Sliders (name = start value, range)
- count = 12 (1 to 200): how many bands the range from "low" to "high" is cut in
- low = 0 (-10 to 10): the value where the first band starts
- high = 1 (-10 to 10): the value where the last band ends
- offset = 0 (-1 to 1): moves the lines, in bands: with a time wired in they walk
- width = 1.5 (0.2 to 60): the width of a line, in pixels
- major = 5 (1 to 50): every so many lines is a major line (1: all alike)
- thick = 2.5 (1 to 10): how many times as wide a major line is
- reach = 1.5 (0.5 to 8): how far apart it looks for the slope, in pixels: higher is calmer on a noisy field

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (2, the recipes and the smallest first)
- recipe "Lines of a map"
- example "Water: waves that meet and run through each other"
