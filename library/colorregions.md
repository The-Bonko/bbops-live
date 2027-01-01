# colorregions: Color Regions
Shelf: Filter

Snaps every place to the nearest pair of colours of a palette, so a blur between two colours becomes the edge between them, and nothing in between stays. On "memory", inside a Block with an Ink Drop, an Ink Comb or a Warp, it makes that edge a little steeper every step, so colour that is moved for minutes keeps sharp regions and the edges stay where they were. On "picture", after the block, it draws the edge one pixel of the screen wide, at any size.

## In
- source (color): the colours to snap
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- as = "picture" (one of picture | memory): "picture": the edge one pixel of the screen wide, after a block; "memory": inside a block, it keeps edges sharp step by step
- keep = 0.15 (0 to 1): for memory: how much steeper an edge gets every step; more is sharper, too much makes steps along a slanted edge
- edge = 1 (0.25 to 20): for picture: how many pixels wide an edge is
- colours = "6" (one of 2 | 3 | 4 | 5 | 6): how many colours the palette has
- colour1 = [0.937,0.925,0.894] (a list of 3): the first colour
- colour2 = [1,0.353,0.212] (a list of 3): colour 2
- colour3 = [1,0.761,0.239] (a list of 3): colour 3
- colour4 = [0.184,0.42,1] (a list of 3): colour 4
- colour5 = [0.075,0.639,0.42] (a list of 3): colour 5
- colour6 = [0.086,0.086,0.102] (a list of 3): colour 6

## Used in (1, the recipes and the smallest first)
- example "Marbling: drops of ink that push each other into rings, combed by hand"
