# holo: Holo
Shelf: Filter

Makes a picture a hologram. "projection" is the light of a projector in the air: one tint, running lines, the colours a little apart, a glowing edge, flicker and a band that slips now and then; what is dark lets the ground through. "foil" is the rainbow of a foil card: bands of colour that move as it tilts, and glitter that lights up at some angles. Wire the x and y of a Pointer into "tiltx" and "tilty" to tilt it by hand.

## In
- source (color): the picture that becomes a hologram: a Text, a logo, a film
- height (mono) "mask": for "foil": a relief the rainbow follows, as if pressed into the foil: a Noise, a Text, a Height to Normal of a picture
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- look = "projection" (one of projection | foil): "projection": light in the air with lines and flicker. "foil": the rainbow of a foil card
- tint = [0.35,0.9,1] (a list of 3): the colour of the light
- amount = 1 (0 to 1): how much of the effect: 0 is the picture as it was
- lines = 4 (0 to 40): how far apart the lines are, in pixels; 0 is none
- run = 20 (-400 to 400): how fast the lines run, in pixels per second
- split = 3 (0 to 40): how far red and blue lie apart, in pixels
- edge = 0.6 (0 to 2): how much the edges of the picture glow
- bands = 3 (0.2 to 20): how many rainbows lie across the canvas
- glitter = 0.5 (0 to 2): how much fine glitter lights up as it tilts
- tiltx = 0 (-1 to 1): how far it is tilted to the side: wire the x of a Pointer into it, with a range from -1 to 1
- tilty = 0 (-1 to 1): how far it is tilted forward
- sway = 0.3 (0 to 1): how much it tilts on its own, slowly
- flicker = 0.3 (0 to 1): how much the light flickers
- glitch = 0.3 (0 to 1): how often a band of the picture slips sideways
- seed = 1 (0 to 99): another seed, other flicker and glitches

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (2, the recipes and the smallest first)
- example "A word in the air as a hologram"
- example "Foil letters that shine as the pointer moves over them"
