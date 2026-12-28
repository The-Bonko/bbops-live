# meshtransform: Mesh Transform
Shelf: Points

Moves, turns and scales a mesh, around a point or every piece around its own middle. Wire a Falloff (or any mask) into "mask" and only what lies inside it moves, fading out with it: with "around" on "each piece" the faces near the Falloff fly apart while the rest stays, with "a point" the mesh bends softly where the mask fades.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- mask (mono): where it works: 1 fully, 0 not at all. Read at every corner (around a point) or at the middle of every piece, in space when it is a Falloff in space
- every slider with a number, as "p:<name>", but px, py, pz

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- around = "a point" (one of a point | each piece): "a point": the whole mesh turns and scales around the point below. "each piece": every face turns and scales around its own middle (a piece of two triangles is a quad)
- px = 50 (-100 to 200) [takes no wire] [only when around is a point]: for "a point": where it turns, in % of the canvas width
- py = 50 (-100 to 200) [takes no wire] [only when around is a point]: in % of the canvas height
- pz = 0 (-400 to 400) [takes no wire] [only when around is a point]: in % of the canvas height, above 0 towards you
- x = 0 (-200 to 200): how far it moves to the right, in % of the canvas height
- y = 0 (-200 to 200): how far it moves down, in % of the canvas height
- z = 0 (-400 to 400): how far it moves towards you, in % of the canvas height
- turn = 0 (-720 to 720): around the upright axis, in degrees
- tilt = 0 (-720 to 720): forwards or backwards, in degrees
- roll = 0 (-720 to 720): in the plane of the canvas, in degrees
- scale = 1 (0 to 20): how large: 1 as it comes in
