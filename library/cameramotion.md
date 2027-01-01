# cameramotion: Camera Motion
Shelf: Field

Says for every place of a picture how fast it moves over the canvas because the camera moves, in pixels a second. It needs the "depth" of that picture (of a Shade, a Volume Surface or a Render Points) and looks through the same camera. A Vector Blur smears the picture along it. It only knows the camera: a thing that moves by itself stands still in it.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- depth (mono): how far every place is from the camera. Nothing wired: everything lies in the canvas
- camera (camera): the Camera the depth was made with. Nothing wired: the one the picture in front of this node was made with
- every slider with a number, as "p:<name>"

## Out
- flow (vector) "flow"

## Sliders (name = start value, range)
- gain = 1 (-20 to 20): makes the flow stronger. 1 is as fast as the camera moves; below 0 it goes the other way

## Used in (1, the recipes and the smallest first)
- example "Motion blur: a camera that sweeps past"
