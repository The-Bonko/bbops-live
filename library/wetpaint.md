# wetpaint: Wet Paint
Shelf: Simulate

Paper that remembers paint: what comes into "paint" is wet, creeps until the paper stops it, mixes as pigment (blue and yellow give green), and dries with a dark edge. Dry paint stays where it is. "push" is what a brush drags along, "flow" a stream that moves the wet paint: a Noise, a swarm, music. "height" and "wet" are for a Light Cast (its "height" and "gloss"): wet paint shines, dry paint is mat. "layer" is the paint without its paper: lay it over anything. "loop" is only what is still wet: send it through a Transform or a Warp back into "paint" for a loop of your own.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- paint (color): the paint that is laid down at this moment: a Brush, a Text, any picture with coverage
- push (vector) "flow": what drags the wet paint along, in pixels per second: "push" of a Brush
- flow (vector): a stream that moves the wet paint, in pixels per second: the "flow" of a Noise or a Smoke
- every slider with a number, as "p:<name>"

## Out
- out (color)
- height (mono)
- wet (mono) "mask"
- painted (mono) "mask"
- layer (color)
- loop (color)

## Sliders (name = start value, range)
- wet = 0.6 (0 to 1): how much water is in the paint
- spread = 0.4 (0 to 1): how far wet paint creeps: 0 stays where it was laid
- edge = 0.5 (0 to 1): how dark the edge gets where it dries
- dry = 6 (0.1 to 600): seconds before it is dry
- fade = 0 (0 to 600): seconds before dry paint has gone again; 0 is never
- fades = "evenly" (one of evenly | at the end): how dry paint goes: "evenly" pales from the moment it was laid, "at the end" stays as strong as it was for most of "fade" and goes in its last quarter
- thick = 0.1 (0 to 1): how much body it has: 0 is watercolour, which lets all below it through, 1 is oil paint, which covers and stands up from the canvas
- mix = "pigment" (one of pigment | as colours): "pigment" mixes as paint does: blue and yellow give green. "as colours" mixes as the colours of a screen: they give grey
- drag = 1 (0 to 3): how strongly "push" and "flow" take the wet paint along
- clear = 0 (0 to 1): a clean sheet while it is above 0.5: wire the "held" of a Key into it
- paper = [0.955,0.945,0.915] (a list of 3): the colour of the paper. Paint only takes light away, so it shows best on a light one
- rough = 0.5 (0 to 1): how rough the paper is: you see its grain in the paint, and the water stops on it in a ragged line
- grains = 6 (1 to 100): how large the grain is, in pixels
- grid = "fine" (one of fine | full | half): how fine it remembers: "fine" is twice as fine as the grid of the canvas, "half" is cheap

## Presets
- Watercolour: {"wet":0.7,"spread":0.45,"edge":0.5,"dry":6,"thick":0.05}
- Ink on wet paper: {"wet":1,"spread":0.85,"edge":0.25,"dry":10,"thick":0,"rough":0.7}
- Gouache: {"wet":0.4,"spread":0.12,"edge":0.3,"dry":4,"thick":0.6}
- Oil: {"wet":0.4,"spread":0,"edge":0,"dry":20,"thick":0.95,"rough":0.3}
- Pale stain: {"wet":0.9,"spread":0.6,"edge":0.6,"dry":3,"fade":12,"thick":0}

## Used in (1, the recipes and the smallest first)
- recipe "Paint with the mouse"
