# blockend: Block End
Shelf: Simulate

The end of a block. It keeps what comes in, and its Block Begin gives that back on the next step. Its output is what the block holds now. "iterations" runs everything between Begin and End that many times per step. With "type" on volume the block keeps a volume in a box of cells: a shape that grows, wears away or leaves a trail, with a Math or a Remap on its distance, a Noise in space and a Volume Combine between Begin and End.

It is one of a pair: its Block Begin says which End it belongs to, with "block": "<id of this node>" beside its "type".

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any): what the block holds after this step
- no slider takes a wire

## Out
- out (as its input)

## Sliders (name = start value, range)
- type = "color" (one of color | mono | vector | volume): what the block holds; what comes in is converted to it. "volume": a shape or smoke in space, kept in a box of cells (wire a volume into "init" of its Block Begin)
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128 | 192): how sharp the volume in the block is: how many cells its box has each way. This is the number to raise when it looks coarse or blocky. Twice the number is eight times the work; a smaller box (tab Box) is sharper for free
- keep = "distance" (one of distance | density): what the block remembers of the volume: the distance to its surface (a solid: for a Volume Surface, rays and points that collide), or its density (smoke: for a Volume Render). Every other row goes through the block without being kept
- straighten = "on" (one of on | off): for "distance": pulls what it holds back towards a true distance every step, and keeps it near the surface. A sum on a distance (a Math that subtracts a noise) leaves steps and cliffs without it. "off" keeps exactly what comes in
- smooth = 0.3 (0 to 1) [takes no wire]: for "straighten": how much the surface is evened out every step: round and soft at a high number, finer and rougher at a low one
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it
- grid = "full" (one of fine | full | half): how fine it remembers: "fine" is twice as fine as the grid of the canvas (four times the work), "half" is coarser and cheaper
- iterations = 1 (1 to 32) [takes no wire]: how often the block runs in one step of 1/60 s
- precision = "full" (one of full | half): how exactly it remembers: "full" is 32 bits per number (distances, counts, anything that adds up), "half" is 16 bits: half the memory and faster on a phone, fine for pictures between 0 and 1, as Trail uses

## Used in
- recipe "Datamosh"
- recipe "An ink trail"
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Marbling: drops of ink that push each other into rings, combed by hand"
- example "Life: cells that are born and die by their neighbours"
- example "Coral from blocks: the same growth, built open"
- example "Drift: a letter that is carried off on a flow"
- example "Reaction: two substances that grow shells inside shells"
- example "Sponge: the same reaction from many specks"
