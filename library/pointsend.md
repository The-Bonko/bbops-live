# pointsend: Points End
Shelf: Points

The end of a block for points. It moves every point along its speed, makes it older, and keeps the result; its Points Begin gives that back on the next step. Its output is the points as they are now: wire it into Render Points. "substeps" runs the block more often per frame, in smaller steps.

It is one of a pair: its Points Begin says which End it belongs to, with "block": "<id of this node>" beside its "type".

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points after everything in the block
- every slider with a number, as "p:<name>", but substeps, timescale

## Out
- out (points)

## Sliders (name = start value, range)
- substeps = 1 (1 to 8) [takes no wire]: how often the block runs in one frame of 1/60 s: more is steadier for fast points and collisions, and costs as much more
- timescale = 1 (0 to 4) [takes no wire]: how fast time runs in the block: 0 stands still, 0.5 is slow motion. Read once a step from the slider, so it takes no wire; keys on it do move it
- drag = 0.5 (0 to 20): how fast a point loses its speed: 0 never
- fade = 0.15 (0 to 0.5): the part of its life in which a point grows at birth and shrinks before it dies

## Used in (35, the recipes and the smallest first)
- recipe "Points that gather round the mouse"
- recipe "Differential growth"
- recipe "Flock"
- recipe "It spreads from point to point"
- recipe "Trails of light"
- recipe "Cards you can grab and throw"
- recipe "Particle life"
- recipe "It rests, and wakes when touched"
- recipe "Click and they fall into place"
- recipe "Letters that bounce off a shape"
- recipe "Collect with a hit"
- recipe "Burst from the click"
- and 23 more
