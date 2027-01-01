# meshdeform: Mesh Deform
Shelf: Points

Bends a mesh as space bends: "noise" wobbles it, "bend" curves it along "axis", "twist" turns it more the further along, "taper" makes it narrower towards one end, "along normal" pushes every corner out along the way it faces by a field (wire a Noise into "field"). The way the faces face follows the bending, so the light falls right. Wire a Falloff or any mask into "mask" for only a part. A plain box has too few corners to bend: put a Subdivide before it, or give the Shape 3D more rows and columns.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- field (mono): for "along normal": how far each corner goes out, as a part of "amount", read at the corner (front, or in space for a Falloff in space)
- mask (mono): where it bends: 1 fully, 0 not at all, read at every corner
- the sliders amount, as "p:<name>"

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- mode = "noise" (one of noise | bend | twist | taper | along normal): how it bends
- amount = 5 (-720 to 720): how much: for noise and along normal how far, in % of the canvas height; for bend and twist degrees per % of the canvas height along "axis"; for taper % narrower per % along
- size = 20 (0.5 to 400) [takes no wire] [only when mode is noise]: for noise: how large its waves are, in % of the canvas height
- speed = 0 (0 to 4) [takes no wire] [only when mode is noise]: for noise: how fast it changes; 0 holds it still
- axis = "x" (one of x | y | z) [only when mode is bend or twist or taper]: along which line it bends, twists or narrows: x across, y down, z towards you
- cx = 50 (-100 to 200) [takes no wire] [only when mode is bend or twist or taper]: where the middle of the bend is, in % of the canvas width
- cy = 50 (-100 to 200) [takes no wire] [only when mode is bend or twist or taper]: in % of the canvas height
- cz = 0 (-400 to 400) [takes no wire] [only when mode is bend or twist or taper]: in % of the canvas height, above 0 towards you

## Used in (1, the recipes and the smallest first)
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
