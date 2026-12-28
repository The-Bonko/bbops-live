# hologram: Hologram
Shelf: Recipes

A picture as the light of a projector in the air, made of blocks: one tint, lines that run, red and blue a little apart, an edge that glows, flicker and now and then a band that slips sideways. What is dark lets the ground through, so it lies over anything. Inside are a Kernel for the slip and the tilt, a Channel Split, two Transforms and a Channel Join for the colours, an Edge Detect, a Line Pattern and a Kernel that puts it together: press I to see them, and "Make editable" to change them.

## In
- source (color): the picture that becomes a hologram: a Text, a logo, a film
- height (mono) "mask": for "foil": a relief the rainbow follows, as if pressed into the foil: a Noise, a Text
- the sliders amount, tiltx, tilty, sway, seed, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- look = "projection" (one of projection | foil): "projection": light in the air with lines and flicker. "foil": the rainbow of a foil card that moves as it tilts
- tint = [0.35,0.9,1] (a list of 3) [only when look is projection]: the colour of the light
- lines = 4 (0 to 40) [takes no wire] [only when look is projection]: how far apart the lines are, in pixels; 0 is none
- split = 3 (0 to 40) [takes no wire] [only when look is projection]: how far red and blue lie apart, in pixels on a canvas 1920 wide
- edge = 0.6 (0 to 2) [takes no wire] [only when look is projection]: how much the edges of the picture glow
- glitch = 0.3 (0 to 1) [takes no wire] [only when look is projection]: how often a band of the picture slips sideways
- run = 5 (-100 to 100) [takes no wire] [only when look is projection]: how fast the lines run, in lines per second
- flicker = 0.3 (0 to 1) [takes no wire] [only when look is projection]: how much the light flickers
- bands = 3 (0.2 to 20) [takes no wire] [only when look is foil]: how many rainbows lie across the canvas
- glitter = 0.5 (0 to 2) [takes no wire] [only when look is foil]: how much fine glitter lights up as it tilts
- amount = 1 (0 to 1): how much of the effect: 0 is the picture as it was
- tiltx = 0 (-1 to 1): how far it is tilted to the side: wire the x of a Pointer into it, with a range from -1 to 1
- tilty = 0 (-1 to 1): how far it is tilted forward
- sway = 0.3 (0 to 1): how much it tilts on its own, slowly
- seed = 1 (0 to 99): another seed, other flicker and glitches

## Presets
- Projection: {}
- Calm: {"lines":3,"split":1,"glitch":0,"flicker":0.05}
- Foil card: {"look":"foil"}
- Broken signal: {"lines":8,"split":9,"edge":1.2,"glitch":0.9,"flicker":0.8}

## Used in
- example "A word in the air as a hologram, made of blocks"
- example "Foil letters of blocks that shine as the pointer moves over them"
