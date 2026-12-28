# tonemap: Tone Map
Shelf: Adjust

Brings light that is brighter than white back into the picture, the way film does: bright parts roll off softly and keep their colour, where they would clip to flat white. Put it last, behind a Volume Render or a Shade and its Glow. "exposure" makes the whole picture brighter or darker first, in stops.

## In
- source (color): the picture, with light that may be brighter than white
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- exposure = 0 (-8 to 8): brighter or darker before the curve, in stops: +1 is twice the light
- curve = "filmic" (one of filmic | soft | none): "filmic" has the contrast of film, with deep darks and a long shoulder; "soft" only bends the bright end and leaves the rest as it is; "none" is the exposure alone
- light = "screen" (one of screen | linear): what the numbers of the picture are: "screen" bends them as they come; "linear" first turns them into real light and back again after the curve, for a Shade with "tone" on open
- white = 4 (1 to 64): for "soft": how bright light has to be to come out white

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in
- example "Volumes: a glowing ball inside a dark cloud"
- example "Volumes: a fire, and the smoke it leaves"
- example "Volumes: the fire in house colours"
