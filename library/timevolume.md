# timevolume: Time Volume
Shelf: Volume

Stacks the last moments of a picture into a block in space: now in front, the oldest moment at the back. Something that moves becomes a solid of its way through time. Look at it with a Volume Surface and a Shade (the solid where the picture is brighter than "threshold"), or with a Volume Render as glowing smoke, and turn a Camera around it. In the tab Cut, a plane takes the front away: at a slant its face shows every place of the picture at another moment, a slit-scan in space. Set "threshold" and "bright" to 0 to keep a whole film as a solid block. "threshold" and "bright" work on the moments that are kept from then on.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the picture that is kept: a moving Text, a film, a camera
- every slider with a number, as "p:<name>", but threshold, bright, reach

## Out
- out (volume)

## Sliders (name = start value, range)
- show = "solid" (one of solid | shell): solid: a solid where the picture is brighter than "threshold". shell: a box whose faces show the picture: now in front, the oldest moment at the back, and on the sides the edges of the picture through time, at every step and as sharp as the picture
- depth = 120 (1 to 600): how deep the block is, in % of the canvas height: the oldest moment lies that far behind now
- threshold = 0.4 (0 to 1) [takes no wire] [only when show is solid]: for a solid: where the picture is brighter than this, it is inside. It works on the moments kept from then on
- bright = 1 (0 to 1) [takes no wire] [only when show is solid]: how much the brightness counts besides the alpha: 0 is only the alpha (every part of a picture with coverage is solid)
- cut = 0 (0 to 1): takes away the front of the block, down to this part of the way back: 0 keeps it all, 0.5 cuts it through the middle
- slant = 0 (-80 to 80): leans the cut, in degrees: 0 is one moment, at a slant every place of the face is another moment (a slit-scan)
- spin = 0 (-180 to 180): which way the cut leans: 0 from left to right, 90 from top to bottom
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- scale = 1 (0.05 to 10): how large the whole block is: 0.5 is half as wide, high and deep
- reach = 3 (0.2 to 4) [takes no wire] [only when show is solid]: how much of the guessed distance a ray may walk at once: 4 is all of it and fastest, lower misses fewer thin parts
- frames = "24" (one of 8 | 16 | 24 | 32 | 48 | 64 | 96 | 128): how many pictures it keeps. Above 64 a phone (the Web target) keeps 64, each further apart, so it reaches as far back
- every = "2" (one of 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16): a picture is kept every so many steps of 1/60 s: higher reaches further back with the same memory, but moves in jumps that are blended. 64 pictures every 16 steps reach 17 seconds back
- detail = "medium" (one of low | medium | high): the size of the kept pictures: low 256, medium 384, high 512 on the long side
- aspect = "16:9" (one of 16:9 | 4:3 | 1:1 | 3:4 | 9:16): the shape of the kept pictures: choose the shape of your canvas, or they are stretched and softer

## Used in
- example "A slit-scan in space: a block of moments, cut at a slant"
- example "A moving dot as a sculpture of its way through time"
- example "Time Volume: a cube of time, its sides the edges of the picture"
