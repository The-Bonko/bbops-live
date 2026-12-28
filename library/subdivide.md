# subdivide: Subdivide
Shelf: Points

Splits every triangle into four, "levels" times: 4, 16 or 64 triangles for each. The shape stays as it is, but it has more corners, so a Mesh Deform bends it smoothly and a Poly Extrude works on smaller faces. It stays within the triangles the target allows (Web 65 536, Desktop 262 144, Render 1 048 576). For a rounder shape, Smooth (cooked) is the one.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- no slider takes a wire

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- levels = 1 (1 to 3) [takes no wire]: how many times every triangle is split into four
