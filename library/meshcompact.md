# meshcompact: Mesh Compact
Shelf: Points

Keeps only the triangles a mesh really has, packed tight: what a Poly Extrude on a group left empty (its walls of the faces outside the group), what a Mesh Group deleted, the room after the end. Each live node has room for as many triangles as it could make, and a chain of extrudes multiplies that room until the target has none left; after a Mesh Compact the next one starts from the real count. Faces, hard edges, groups (their names too), uv and the colours of the corners stay as they come in. It is cooked: the mesh comes in as a still copy, made again when a number before it changes, so what moves there by itself does not move here.

## In
- mesh (mesh): the mesh to pack: the live nodes before it are drawn once and read back
- every slider with a number, as "p:<name>"

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- hard = 30 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so

## Used in (2, the recipes and the smallest first)
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
