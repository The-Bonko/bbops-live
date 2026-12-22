# lightspread: Light Spread
Shelf: Light

What glows is the light: everything on "emission" shines over the picture, fades with distance and is held back by what stands on "occluder", which casts a shadow. A dot is a lamp, a word is a light box, a thousand points are a thousand lamps. Without "emission" the bright parts of the source shine (above "threshold"). "light" is the light alone. It works on a coarser grid, so shadows are soft; "full" is sharper and four times the work.

## In
- source (color): the picture the light falls over
- emission (color): what gives light, in its own colours. Nothing wired: the bright parts of the source
- occluder (mono) "mask": what holds the light back: 1 blocks it, 0 lets it through
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)
- light (color)

## Sliders (name = start value, range)
- exposure = 1 (0 to 20): how bright the light is
- radius = 300 (10 to 2000): how far the light reaches, in pixels: at this distance half of it is left
- occlusion = 1 (0 to 1): how much the occluder holds back: 0 lets everything through
- threshold = 0.6 (0 to 2): without "emission": the source shines where it is brighter than this
- limit = 2 (0.2 to 20): the light never gets brighter than this: it rolls off softly towards it
- blend = "add" (one of add | screen | light only): add: the light on top of the source. screen: the same, and it never clips. light only: without the source
- grid = "half" (one of full | half | quarter): the resolution the light is worked out at: coarser is cheaper and softer
