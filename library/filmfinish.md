# filmfinish: Film Finish
Shelf: Filter

Finishes a picture as film, a tape or an old screen would show it: grain, dust, a split of the colours, the wobble and colour bleed of a tape, scanlines, a curved glass and the three stripes of a screen. Every part is off at 0, so one node is a light grain or a whole broken television. Put it last, before the Output.

## In
- source (color): the picture to finish
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- grain = 0.18 (0 to 1): how strong the grain is
- split = 1.5 (0 to 40): how far red and blue come apart, in pixels, more towards the edges
- scanlines = 0 (0 to 1): how dark the lines of an old screen are
- vignette = 0.25 (0 to 1): how much the corners darken
- grainSize = 1.5 (1 to 12): the size of one grain, in pixels
- dust = 0 (0 to 1): specks and scratches that come and go
- flicker = 0 (0 to 1): how much the brightness jumps from step to step
- bleed = 0 (0 to 60): how far the colour smears to the right, as on a video tape
- wobble = 0 (0 to 60): how far lines shake sideways
- tracking = 0 (0 to 1): a band of noise that rolls down the picture
- lineSize = 4 (2 to 24): the distance between two scanlines, in pixels
- curve = 0 (0 to 1): how round the glass is: the picture bends in at the corners
- subpixels = 0 (0 to 1): how clearly the red, green and blue stripes of a screen show
- subSize = 6 (3 to 90): the width of one pixel of the screen (three stripes), in pixels

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Presets
- Film: {}
- Old film: {"grain":0.4,"grainSize":2,"dust":0.6,"flicker":0.5,"vignette":0.6,"split":0.5}
- VHS: {"grain":0.25,"split":3,"bleed":14,"wobble":4,"tracking":0.6,"scanlines":0.2,"vignette":0.3}
- CRT: {"grain":0.08,"scanlines":0.55,"lineSize":4,"curve":0.5,"subpixels":0.35,"vignette":0.45,"split":2}
- Close up: {"grain":0.05,"subpixels":1,"subSize":30,"split":0,"vignette":0.15}
