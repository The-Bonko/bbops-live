# cloud: Cloud
Shelf: Volume

Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow. Wire a Shape 3D, an Extrude or a Volume Combine into it, and a Volume Render behind it to light it. A Cache with "keep" on density in between makes it faster.

## In
- volume (volume): the shape that is filled with smoke
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- amount = 1 (0 to 10): how thick the smoke is inside
- soft = 60 (1 to 1000): how far in from the edge the smoke reaches its full thickness, in pixels
- billow = 110 (0 to 2000): how far the noise pushes the edge in and out, in pixels
- scale = 22 (1 to 400): how large the largest billows are, in % of the canvas height
- layers = "4" (one of 1 | 2 | 3 | 4 | 5 | 6): how many noises on top of each other, each half as large: more gives finer wisps and costs more
- seed = 0 (0 to 1000): another number is another cloud

## Used in (3, the recipes and the smallest first)
- recipe "Sparks in smoke"
- example "Fog and smoke: a cloud that drifts through the beams and cuts them"
- example "Volumes: a glowing ball inside a dark cloud"
