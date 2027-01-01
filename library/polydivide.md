# polydivide: Poly Divide
Shelf: Points

Divides every face of a mesh into rows and columns of faces of their own: a wall into floors and bays, a panel into a grid of tiles. The rows lie in the face's own way up (on a wall they are level, counted from the bottom), the columns go across from the left as seen from outside, so every side of a box is divided alike and the rows meet around its corners. The new faces are real quads: a Poly Extrude after it insets and pushes out each one (windows), a Mesh to Points puts a point on each (details by a Copy to Points). It writes groups (Writes groups): firstrow, lastrow, evenrows, firstcol, lastcol, evencols; any other row or column is a Mesh Group: "index" every = columns, offset = the column (from 0); "code" (face / 4u) % 8u == 2u is the third row of 8 rows by 4 columns. With "only" it divides the faces of one group alone; the rest passes as it is. It makes two triangles per cell of every triangle (a quad uses half of them): a Mesh Compact after it keeps only those that are there. A sharply tapered quad may show hairlines along its diagonal.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- no slider takes a wire

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- rows = 4 (1 to 64) [takes no wire]: how many rows each face gets, stacked from the bottom up (on a wall: the floors)
- columns = 4 (1 to 64) [takes no wire]: how many columns each face gets, from the left across (on a wall: the bays)
- only = "all" (one of all | group | name): "all": every face. "name": only the faces of the group "named" (made by a Mesh Group, or by a node itself: "top" and "side" of a Poly Extrude, "front", "back", "bevel" and "side" of a Bevel Extrude, "cut" of a Boolean, "caps" of a Revolve or Sweep). "group": only those of a group by its number, 1 to 32
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)
- named = "" (text) [only when only is name]: the name of the group: one a node before it makes (the list) or a Mesh Group wrote
- writes_firstrow = "firstrow" (text): the name of the group of the lowest row of cells of every face, for the nodes after it ("only" on name). Rename it (say "firstrow2" for a second one in a chain) or leave it empty to write no group
- writes_lastrow = "lastrow" (text): the name of the group of the highest row of cells, for the nodes after it ("only" on name). Rename it (say "lastrow2" for a second one in a chain) or leave it empty to write no group
- writes_evenrows = "evenrows" (text): the name of the group of every second row (the 2nd, 4th… from the bottom), for the nodes after it ("only" on name). Rename it (say "evenrows2" for a second one in a chain) or leave it empty to write no group
- writes_firstcol = "firstcol" (text): the name of the group of the column of cells on the left of every face, for the nodes after it ("only" on name). Rename it (say "firstcol2" for a second one in a chain) or leave it empty to write no group
- writes_lastcol = "lastcol" (text): the name of the group of the column on the right, for the nodes after it ("only" on name). Rename it (say "lastcol2" for a second one in a chain) or leave it empty to write no group
- writes_evencols = "evencols" (text): the name of the group of every second column (the 2nd, 4th… from the left), for the nodes after it ("only" on name). Rename it (say "evencols2" for a second one in a chain) or leave it empty to write no group

## Used in (1, the recipes and the smallest first)
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
