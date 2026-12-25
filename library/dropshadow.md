# dropshadow: Drop Shadow
Shelf: Recipes

A soft shadow under every thing in a picture, as the light throws it: letters, pieces, shapes. Wire the things (on nothing, before the ground) into "picture", and put what comes out over the ground with a Blend. Wire into "height" what lifts them, 0 to 1 (the Falloff that makes letters come up under the mouse, the "thickness" of a Render Points): what stands higher throws its shadow further away, and lighter. Inside are a Kernel that reads where the shadow falls, a Blur, and a Kernel that lays the picture over it.

## In
- picture (color): the things that throw a shadow, on nothing (their cover is their shape)
- height (mono): how high each thing stands, 0 to 1, read where the thing is. Nothing wired: all lie on the ground
- every slider with a number, as "p:<name>", but lift

## Out
- out (color)
- shadow (mono) "mask"

## Sliders (name = start value, range)
- x = 6 (-200 to 200): how far the shadow falls to the right of a thing on the ground, in pixels
- y = 10 (-200 to 200): how far it falls down, in pixels
- soft = 10 (0 to 200): how soft its edge is, in pixels
- opacity = 0.35 (0 to 1): how dark the shadow is
- lift = 3 (0 to 20) [takes no wire]: how much further a thing at height 1 throws its shadow: 3 is four times as far. It is lighter as well
- colour = [0.22,0.17,0.12] (a list of 3): the colour of the shadow
