# pointsend: Points End
Shelf: Points

The end of a block for points. It moves every point along its speed, makes it older, and keeps the result; its Points Begin gives that back on the next step. Its output is the points as they are now: wire it into Render Points. "substeps" runs the block more often per frame, in smaller steps.

It is one of a pair: its Points Begin says which End it belongs to, with "block": "<id of this node>" beside its "type".

## In
- points (points): the points after everything in the block
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- substeps = 1 (1 to 8): how often the block runs in one frame of 1/60 s: more is steadier for fast points and collisions, and costs as much more
- timescale = 1 (0 to 4): how fast time runs in the block: 0 stands still, 0.5 is slow motion
- drag = 0.5 (0 to 20): how fast a point loses its speed: 0 never
- fade = 0.15 (0 to 0.5): the part of its life in which a point grows at birth and shrinks before it dies

## Used in
- recipe "A floor that falls where you click"
- recipe "Trails of light"
- recipe "A picture that breaks into pieces"
- recipe "Glass that breaks and falls"
- example "Points with memory: a picture that lets go"
- example "Points with memory: a crowd that makes room"
- example "Kinetic type: letters that let go and come back"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
- example "Points that draw the way they have come, in ink"
- example "Letters full of balls: they bump into each other"
- example "Cracks: break through a palette of glass"
- example "A photo that cracks and falls in a heap of shards"
