# meshmerge: Mesh Merge
Shelf: Points

Up to four meshes as one: first all triangles of "a", then of "b", "c" and "d". One Render Mesh draws them all, and every node after it works on all of them. For a mesh in the place of what two solids share or cut out, that is a Boolean (it cooks); this only puts them together.

## In
- a (mesh) "mesh": the first triangles
- b (mesh) "mesh": the triangles that come after those before
- c (mesh) "mesh": the triangles that come after those before
- d (mesh) "mesh": the triangles that come after those before

## Out
- mesh (mesh)

## Used in (4, the recipes and the smallest first)
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
