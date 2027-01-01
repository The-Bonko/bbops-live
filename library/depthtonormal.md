# depthtonormal: Depth to Normal
Shelf: Filter

Works out where a surface faces from how far away it is, so a Shade can light it. Wire a Live Depth into it and a photo gets new light. A nearness also becomes a "depth" in pixels here, for a Shade, a Surface or a Depth Composite. For a flat height, such as a Noise, there is Height to Normal.

## In
- depth (mono): a nearness (a Live Depth) or a depth in pixels (a Render Points); see "reads"
- every slider with a number, as "p:<name>"

## Out
- out (color) "normal"
- depth (mono) "depth"

## Sliders (name = start value, range)
- reads = "auto" (one of auto | nearness | depth): what comes in: a nearness (0 is far, 1 is near: a Live Depth, or any picture as a height) or a depth in pixels (a Render Points, a Fluid Surface). "auto" goes by what the wire says it is
- near = 0.7 (0.05 to 4): how far away a nearness of 1 is: 1 is in the canvas, 0.5 is halfway between you and the canvas
- far = 1.6 (0.1 to 20): how far away a nearness of 0 is: 1 is in the canvas, 2 is as far behind it as you are in front
- strength = 1 (0 to 10): how strong the relief is in the normal: 1 is as the depth says, 0 is flat
- reach = 6 (1 to 60): how far apart it compares, in pixels: more is smoother, and loses small shapes

## Used in (1, the recipes and the smallest first)
- example "Live Depth: a new lamp in the picture of your camera"
