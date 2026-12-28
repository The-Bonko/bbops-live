# volumecombine: Volume Combine
Shelf: Volume

Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the first without the second, or both with a rounded join. The density (smoke) follows, without the rounding. Each keeps its own colour, which flows over in a rounded join; the other rows come from "a".

## In
- a (volume): the first volume
- b (volume): the second volume
- c (volume): one more volume: it joins as "b" does, after the ones above it
- d (volume): one more volume: it joins as "b" does, after the ones above it
- e (volume): one more volume: it joins as "b" does, after the ones above it
- f (volume): one more volume: it joins as "b" does, after the ones above it
- g (volume): one more volume: it joins as "b" does, after the ones above it
- h (volume): one more volume: it joins as "b" does, after the ones above it
- i (volume): one more volume: it joins as "b" does, after the ones above it
- j (volume): one more volume: it joins as "b" does, after the ones above it
- k (volume): one more volume: it joins as "b" does, after the ones above it
- l (volume): one more volume: it joins as "b" does, after the ones above it
- mask (volume): for "morph": where it is b already. Inside this shape the morph is as far as "amount" says, outside it fades back to a over "feather": move the mask through a word and it changes letter by letter. For "subtract" with "only": where b is cut out (a shape, or the density of a Volume Measure). Nothing wired: everywhere
- every slider with a number, as "p:<name>", but spread

## Out
- out (volume)

## Sliders (name = start value, range)
- mode = "union" (one of union | intersect | subtract | smooth | smooth subtract | smooth intersect | morph): both shapes, only where they overlap, a without b, or both with a rounded join. "smooth subtract" and "smooth intersect" cut with a rounded edge. "morph" goes from a to b with "amount": one shape that becomes the other
- amount = 0.5 (0 to 1) [only when mode is morph]: for "morph": 0 is a, 1 is b, in between a shape between the two. Colours and materials go along
- smooth = 30 (0 to 400): for "smooth": how wide the rounded join is, in pixels
- only = "everywhere" (one of everywhere | inside the mask | by the density of the mask) [only when mode is subtract]: for "subtract": where b is cut out of a. "everywhere": as a plain subtract. "inside the mask": only inside the shape in "mask", fading out over "feather". "by the density of the mask": as deep as the density of "mask" says, 0 nothing and 1 all of b: a Volume Measure on "edges" in "mask" cuts b out of the edges only (Edge Damage)
- spread = 1 (0.01 to 100) [takes no wire] [only when mode is subtract, only is by the density of the mask]: for "by the density of the mask": the shortest way, in % of the canvas height, over which that density can go from 0 to 1. A ray takes smaller steps by it: too much and the cut shows holes, too little and it costs more steps
- feather = 40 (1 to 1000): for "mask": over how far outside the mask it fades, in pixels. Little of it is a steep rim, and costs more steps

## Used in
- recipe "A morph that wipes through"
- recipe "One solid, two letters"
- example "Rays: a gold ring in a photo studio"
- example "Displace: a ball becomes a rock, in three steps"
- example "Mesh In: a model of your own in the light"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
- example "Glass: a glass b in front of an ink b, on lime"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Water: clear water that splashes into a blue dish, with the light it bends"
- example "Volumes: a glowing ball inside a dark cloud"
