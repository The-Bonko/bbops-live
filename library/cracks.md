# cracks: Cracks
Shelf: Generate

Cracks that grow, and the pieces between them. "craquelure" is old paint or dried mud, "fracture" is rock and ice, "impact" is glass that was hit at a place. "progress" lets them run outwards from that place. Every piece has a number, a middle and a distance to its border: wire "cells" into a Cell Transform, or into a Cells to Points to let the pieces fall. "out" is 1 in a crack. The pieces are always whole, also where the cracks have not come yet.

## In
- place (vector): where the cracks begin, 0 to 1 over the canvas, as the "pos" of a Pointer gives it. It takes the place of px and py
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- distance (mono)
- id (mono)
- centre (vector)
- cells (cells)

## Sliders (name = start value, range)
- type = "craquelure" (one of craquelure | fracture | impact): how it breaks: "craquelure" in rounded pieces with finer cracks inside, "fracture" in long pieces along one direction, "impact" in rays and rings around the place
- scale = 260 (20 to 4000): how large the pieces are, in pixels
- width = 5 (0 to 200): how wide the main cracks are, in pixels
- detail = 0.5 (0 to 1): how many fine cracks there are inside the pieces. 0 has none and is the fastest
- rough = 1 (0 to 2): how much the cracks wander: 0 is straight
- direction = 30 (-180 to 180): for "fracture": which way the pieces lie, in degrees: at 0 their long side is level
- rays = 13 (3 to 64): for "impact": how many cracks run outwards
- seed = 0 (0 to 99): another seed breaks it another way
- progress = 1 (0 to 1): how far the cracks have come: 0 is whole, 1 is all of them. For keys, or the end of an Envelope
- px = 50 (0 to 100): where they begin, in % of the canvas width
- py = 50 (0 to 100): where they begin, in % of the canvas height
- reach = 120 (1 to 400): how far from that place they have come at the end, in % of the canvas height

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (6, the recipes and the smallest first)
- recipe "Cracks"
- recipe "Dry mud"
- recipe "Cracks that grow where you click"
- recipe "Glass that breaks and falls"
- example "A photo that cracks and falls in a heap of shards"
- example "Cracks: break through a palette of glass"
