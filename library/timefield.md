# timefield: Time Field
Shelf: Filter

Every place shows the picture from its own moment: the field says how far back, from now (0) to "depth" seconds ago (1). A field that goes from left to right gives the old slit-scan, where a moving person is smeared like a wave; a field of your own (a Noise, a Distance, the glow of the pointer) lets time ripple as water does. It keeps a ring of small pictures, as many as "frames", so what it shows is a little softer than the picture itself.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the picture that is kept and looked back in
- field (mono): how far back every place looks, from 0 (now) to 1 (depth seconds ago). Nothing wired: one of the sweeps of "shape"
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- depth = 1 (0 to 8): how many seconds back a place looks where the field is 1. More than the ring holds is cut off: frames times "every" divided by 60
- shape = "left to right" (one of left to right | right to left | top to bottom | bottom to top | out from the middle | into the middle | diagonal | rings): the field when none is wired in
- curve = 1 (0.2 to 4): above 1 most of the picture is near now, below 1 near the oldest moment
- offset = 0 (0 to 1): what is added to the field: moves the whole picture back in time
- frames = "24" (one of 8 | 16 | 24 | 32 | 48 | 64 | 96 | 128): how many pictures it keeps. Above 64 a phone (the Web target) keeps 64, each further apart, so it reaches as far back
- every = "2" (one of 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16): a picture is kept every so many steps of 1/60 s: higher reaches further back with the same memory, but moves in jumps that are blended. 64 pictures every 16 steps reach 17 seconds back
- detail = "medium" (one of low | medium | high): the size of the kept pictures: low 256, medium 384, high 512 on the long side
- aspect = "16:9" (one of 16:9 | 4:3 | 1:1 | 3:4 | 9:16): the shape of the kept pictures: choose the shape of your canvas, or they are stretched and softer

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "Time that smears"
