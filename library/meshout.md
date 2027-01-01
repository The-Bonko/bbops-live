# meshout: Mesh Out
Shelf: Points

Saves the mesh that comes in as a file for another program: GLB (glTF, with colours, normals and uv, for Blender, Cinema 4D, a web page or a game engine) or OBJ. It passes the mesh on unchanged: put it before the Render Mesh. Right click on it and choose "Save mesh file". The named groups of the mesh become parts of the file ("groups"). Hard edges stay hard (a corner on such an edge is two corners in the file). The file is in metres with y upwards; "metres" says how tall the canvas is.

## In
- mesh (mesh): the mesh to save: from any mesh node
- no slider takes a wire

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- format = "glb" (one of glb | obj): "glb": one file with colours, normals, uv and a material. "obj": text that almost every program reads, colours after each corner
- name = "mesh" (text): the name of the file and of the mesh in it
- metres = 1 (0.01 to 100) [takes no wire]: how tall the canvas is in the file, in metres: a shape of half its height is then half as many metres
- groups = "parts" (one of parts | one): "parts": every named group of the mesh (the front, back, bevel and side of a Bevel Extrude, the cut of a Boolean, what a Mesh Group calls) is a part of its own in the file, with a material of that name, so another program can give each its own look. A triangle in several groups goes with the first name in the order of the alphabet. "one": all one part
- facets = "as made" (one of as made | smooth): the normals in the file: "as made" (hard edges sharp), or "smooth" everywhere (as Render Mesh says it)

## Used in (2, the recipes and the smallest first)
- example "A rock of distances made polygons with sharp facets, ready to save as a GLB"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
