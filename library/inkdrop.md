# inkdrop: Ink Drop
Shelf: Filter

A drop of colour falls and grows, and pushes what is around it outward, keeping its area: an older drop becomes a thin ring around the new one, as on a marbling bath. It falls at every click of the pointer (a press that drags only combs), by itself every "every" seconds while nobody presses, or both. Each drop takes the next of its colours. Put it between a Block Begin and a Block End (type color), so what it pushed stays pushed; a Color Regions on "memory" in the same block keeps the edges sharp.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the colour of the step before: the Block Begin
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- falls = "both" (one of on a click | by itself | both): when a drop falls: where the pointer is clicked (a press that drags combs, and drops nothing), by itself at a place by chance while nobody presses, or both
- size = 9 (0.5 to 60): how wide a drop grows: its radius in % of the shorter side of the canvas
- spread = 0.3 (0 to 1): how much the size of one drop differs from the next, by chance
- grow = 0.7 (0.05 to 10): how many seconds a drop takes to grow
- bounce = 0.35 (0 to 1): how far it grows past its size before it settles back: 0 none
- every = 1.6 (0.1 to 60): by itself: seconds between two drops
- quiet = 4 (0 to 60): with both: how many seconds after the last press the drops fall by themselves again
- margin = 15 (0 to 45): by itself: how far from the edge of the canvas a drop falls, in %
- seed = 0 (0 to 99): by itself: another seed, other places
- colours = "5" (one of 1 | 2 | 3 | 4 | 5): how many colours the drops take in turn
- colour1 = [1,0.353,0.212] (a list of 3): the first colour
- colour2 = [1,0.761,0.239] (a list of 3): colour 2
- colour3 = [0.184,0.42,1] (a list of 3): colour 3
- colour4 = [0.086,0.086,0.102] (a list of 3): colour 4
- colour5 = [0.075,0.639,0.42] (a list of 3): colour 5

## Used in (1, the recipes and the smallest first)
- example "Marbling: drops of ink that push each other into rings, combed by hand"
