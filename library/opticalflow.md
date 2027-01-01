# opticalflow: Optical Flow
Shelf: Filter

Says for every place of a film or a camera which way the picture moves there and how fast, in pixels a second. "flow" pushes a Smoke or a Trail, or carries points (a Point Flow with "speed" on 1). "mask" is white where something moves. For one thing that has to be held on to for long, use a Point Tracker.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the picture to look at: a Film In, a Camera In or anything that moves
- every slider with a number, as "p:<name>"

## Out
- flow (vector) "flow"
- mask (mono) "mask"

## Sliders (name = start value, range)
- gain = 1 (-20 to 20): makes the flow stronger. 1 is as fast as in the picture; below 0 it goes the other way
- calm = 0.25 (0 to 1): how far around a place counts along: low is precise and restless, high is smooth. A Time Filter behind it smooths over time
- threshold = 60 (0 to 2000): for "mask": how many pixels a second something has to move
- quality = "normal" (one of fast | normal | fine): how large the picture is that it compares: 256, 384 or 640 places on its longest side. "fine" sees smaller things and asks more of the video card

## Used in (1, the recipes and the smallest first)
- recipe "Datamosh"
