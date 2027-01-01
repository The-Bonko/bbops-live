# dither: Dither
Shelf: Adjust

Gives a picture only a few values per channel and hides the steps with a pattern: from 2 levels (black and white, or the two colours of "duotone") to 32. "bayer" is the regular pattern of old screens and prints, "noise" is grain, "gradient" a grain without clumps. Make "size" larger and every dot becomes a pixel of the old screen.

## In
- source (color): the picture to dither
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- method = "bayer 4" (one of bayer 2 | bayer 4 | bayer 8 | noise | gradient): the pattern of the thresholds. "bayer 2", "bayer 4" and "bayer 8" are matrices 2, 4 and 8 pixels wide
- levels = 2 (2 to 32): how many values a channel keeps: 2 is black or white per channel
- size = 1 (1 to 40): the size of a dot, in pixels: larger gives chunky pixels
- amount = 1 (0 to 1): how strong the pattern is: 0 is a plain posterize
- palette = "source" (one of source | duotone): "source": every channel keeps its own colour. "duotone": the brightness is dithered between "dark" and "light"
- dark = [0.06,0.09,0.07] (a list of 3): the colour for the dark dots
- light = [0.78,0.9,0.55] (a list of 3): the colour for the light dots
- animate = "off" (one of off | on): "on": the grain changes with every picture

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "A picture in two colours"
