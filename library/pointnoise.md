# pointnoise: Point Noise
Shelf: Points

A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else. "type" picks it: "noise" is the soft noise of the Noise node (the same scale, speed and layers give the same pattern), "curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams, "random" is no pattern but a chance for every point by itself: a fine line becomes a rough band. "write" says what it does: move the point, change its size or colour, or write a number under a name of your own (a Point Style reads it). As a number, "noise" is the noise itself and the others are how hard they push there (0 is calm, about 1 is strong). Outside a block it moves points away from where they were made. For points that stream along it, use the Noise section of a Point Force inside a block.

## In
- points (points): the points to change
- every slider with a number, as "p:<name>", but pace

## Out
- out (points)

## Sliders (name = start value, range)
- type = "curl" (one of noise | curl | turbulent | vortex | warped curl | random | lines): the kind of noise; "lines" is no noise but a walk: every point goes in straight lines from one place by chance to the next, within "amount" of where it was made
- write = "place" (one of place | size | colour | number): what the noise changes
- amount = 60 (-2000 to 2000): how far a point moves, in pixels, where the noise pushes with strength 1
- unit = "pixels" (one of pixels | own size): what "amount" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen
- along = "space" (one of space | flat | normal): which way: "space" any way, also in depth, "flat" in the plane of the canvas, "normal" only in and out along the way the point faces
- name = "noise" (text): the name of the number; a, b, c or d writes that number itself
- low = 0 (-10 to 10): what 0 of the noise becomes (for "size": how many times as large)
- high = 1 (-10 to 10): what 1 of the noise becomes
- colour = [1,0.55,0.25] (a list of 3): the colour a point goes to where the noise is 1
- scale = 220 (5 to 4000): the size of the swirls, in pixels
- speed = 0.3 (0 to 5): how fast the pattern changes (0 stands still)
- layers = "2" (one of 1 | 2 | 3 | 4 | 5): how many layers of finer swirls are added, each half as large and half as strong; every layer costs as much again
- warp = 1 (0 to 4): for "warped curl": how far the streams are folded
- stretch = 1 (0.1 to 20): draws the pattern out along "angle": 4 is four times as long
- angle = 0 (-180 to 180): for "stretch": which way, in degrees (0 is sideways, 90 is down)
- evolve = "morph" (one of morph | flow): how it changes in time: "morph" becomes another pattern, "flow" turns its swirls where they are
- seed = 1 (0 to 99): another seed is another pattern
- size = 0 (0 to 1) [only when type is random]: for "random": how much the size of the points varies as well; 1 is from nothing to twice as large
- pace = 0.5 (0 to 10) [takes no wire] [only when type is lines]: for "lines": how many lines a point walks per second; every point turns at a moment of its own
- snap = "off" (one of off | 4 ways | 8 ways) [only when type is lines]: for "lines": "off" goes straight to the next place, "4 ways" only across and up or down (first one, then the other), "8 ways" also at 45 degrees
- readat = "place" (one of place | home): where a point reads the noise: where it is now, or at its home (where it was made or born), so the noise does not slide under a point that moves

## Used in (16, the recipes and the smallest first)
- recipe "Letters that drift apart"
- recipe "Beads in the light"
- recipe "Text made of dust"
- recipe "A drop of liquid"
- recipe "Wandering spots"
- recipe "Glass that follows its points"
- recipe "A landscape of points"
- recipe "Fireflies"
- recipe "A thousand sparks light a wall"
- recipe "Sparks in smoke"
- recipe "Sparks that light a word"
- example "Neighbours: every letter has its own piece of ground"
- and 4 more
