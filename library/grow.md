# grow: Volume Grow
Shelf: Recipes

A solid that changes as time runs: coral or mushrooms grow out of it, it drips, it melts, or it is eaten away. Wire a Shape 3D, an Extrude of a Text or a Mesh In into "volume", and a Studio Look (or a Volume Surface with a Shade) behind it. It is built from blocks: a Block Begin and Block End that keep the volume, Noises in space, a Volume Lookup, Volume Measures, and Maths and Remaps on its distance. Press I to see them, and "Make editable" to grow it your own way. Only "melt" runs on one node inside. What comes out knows how old each part is ("on: age" of a Remap or a Ramp), except for "melt".

## In
- volume (volume): the solid that it starts from
- floor (volume): for "melt": what the melt cannot run into and comes to rest on, a floor or a bowl. Join it to the result with a Volume Combine to see it
- the sliders speed, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- mode = "coral" (one of coral | branches | mushroom | drip | melt | erode): "coral": tubes that fork, along a pattern. "branches": no pattern, it grows where there is room, so branches form by themselves. "mushroom": stems with a cap. "drip": strands that run down from under the shape. "melt": the shape becomes a thick liquid that runs out into a puddle. "erode": a noise eats into the shape
- speed = 6 (0 to 100): how fast it goes, in % of the canvas height a second. At 0 it stands still as it is
- reach = 18 (0.5 to 200) [takes no wire] [only when mode is coral or branches or mushroom or drip or erode]: how far it grows from the shape, or eats into it, in % of the canvas height
- scale = 9 (5 to 200) [takes no wire] [only when mode is coral or branches or mushroom or drip or erode]: how large the pattern is that it grows along, in % of the canvas height: the distance between branches, stems or drips
- amount = 0.35 (0.01 to 1) [takes no wire] [only when mode is coral or mushroom or drip or erode]: how thick and how many: thin branches or few spots at a low number
- up = 0.5 (0 to 1) [takes no wire] [only when mode is coral or branches or mushroom]: how much it prefers to grow upwards
- avoid = 0 (0 to 1) [takes no wire] [only when mode is coral or branches or mushroom or drip]: how much what grows keeps away from itself: it slows down where something is in its way (in a hollow, near another branch), so branches stay apart. "branches" always has at least half of it
- smooth = 0.5 (0 to 1) [takes no wire] [only when mode is coral or branches or mushroom or drip or erode]: how much the surface is evened out every step: round and soft at a high number, finer and rougher at a low one
- seed = 0 (0 to 1000) [takes no wire] [only when mode is coral or branches or mushroom or drip or erode]: another number is another pattern
- tint = [1,0.361,0.2] (a list of 3) [only when mode is coral or branches or mushroom or drip]: the colour of what has grown
- tintAmount = 0 (0 to 1) [takes no wire] [only when mode is coral or branches or mushroom or drip]: how much of that colour what has grown gets, more the further from the shape. At 0 it has the colour of the shape
- resolution = "96" (one of 32 | 48 | 64 | 96 | 128 | 192): how many cells the box has each way: more is sharper, and eight times the work for twice the number
- width = 100 (5 to 400) [takes no wire]: how wide the box of cells is, in % of the canvas height: no larger than what grows needs
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height
