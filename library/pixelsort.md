# pixelsort: Pixel Sort
Shelf: Filter

Puts the pixels along a line in order of brightness, in every stretch that lies between "from" and "to": the bright parts of a picture melt into streaks while the rest stays. Turn "angle" to choose the direction. A "mask" keeps it to a part of the picture. With a "direction" wired (an Edge Flow of the same picture, a Slope, a flow) every patch of the picture sorts its own way: streaks that follow the picture.

## In
- source (color): the picture to sort
- direction (vector): which way the lines run, per place: an Edge Flow, a Slope, an Optical Flow. Only its direction counts, and "angle" turns it further. Nothing wired: "angle" everywhere
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- angle = 90 (-180 to 180): the direction of the lines, in degrees: 0 is to the right, 90 down
- length = 300 (8 to 2000): the longest stretch that is sorted as one, in pixels
- from = 0.25 (0 to 1): pixels darker than this stay where they are
- to = 1 (0 to 1): pixels brighter than this stay where they are
- order = "light last" (one of light last | dark last): which end of a stretch gets the light pixels
- directions = 12 (2 to 64): for "direction": how many directions there are, all around. Places with the same one sort together as a patch: fewer gives larger patches with harder seams, more follows the picture closer and frays
- samples = "128" (one of 64 | 128 | 256): how many places along a stretch are looked at; more is finer and costs more

## Presets
- Falling: {}
- Sideways: {"angle":0,"length":600,"from":0.3}
- Short: {"length":60,"from":0.2,"to":0.85}
- Shadows: {"angle":-90,"from":0,"to":0.45,"order":"dark last"}

## Used in (1, the recipes and the smallest first)
- recipe "Pixel sort along the picture"
