# curvedeform: Curve Deform
Shelf: Curves

Pushes the lines out of shape: "noise" wobbles them, "wave" runs a wave through them, "twist" turns them more the further they are from the middle of the canvas, "bulge" pushes them away from that middle.

## In
- curves (curves): the curves to work on
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- type = "noise" (one of noise | wave | twist | bulge): the way the lines are pushed
- amount = 20 (-1000 to 1000): how far, in pixels
- degrees = 90 (-3600 to 3600): how far it is turned at the distance "scale"
- strength = 0.5 (-1 to 5): above 0 pushes out, below 0 pulls in
- scale = 150 (1 to 4000): the size of the noise or the wave, or how far a twist or a bulge reaches, in pixels
- angle = 0 (-360 to 360): the way the wave runs, in degrees
- speed = 0.3 (-20 to 20): how fast it changes
- seed = 0 (0 to 99): another seed, another wobble
- detail = 12 (1 to 200): the longest stretch, in pixels, that is moved as one
