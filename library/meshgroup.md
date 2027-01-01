# meshgroup: Mesh Group
Shelf: Points

Chooses faces of a mesh and puts them in a group by name, keeps only them or deletes them. A face is chosen by the way it faces ("facing", also any direction), where it lies (in a box or ball), where a mask or Falloff is light, at random, every so many by its number, by its size, by the object of a file, or by a line of code. "within" chooses only among the faces of a group (every third of the "top" of a Poly Extrude), and "mode" puts them in the group, adds them to it, takes them out or keeps those in both. A node after it works on the group with "only" on name; when this node is chosen, its faces show tinted. A quad (two triangles) is chosen as one face.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- mask (mono): for "by" mask: which faces, where it is above "above", read at the middle of each face (a Falloff in space reads where the face is)
- no slider takes a wire

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- by = "facing" (one of facing | mask | random | name | box | sphere | index | size | group | code): how faces are chosen: "facing" by the way they face, "mask" where a mask or Falloff is light, "random", "name" by the object of a file, "box" or "sphere" by where their middle lies, "index" every so many by their number, "size" by their area, "group" all those of "within", "code" by a line of code
- facing = "up" (one of up | down | left | right | front | back | direction) [only when by is facing]: for "facing": which way (front is towards you); "direction" the one below
- dx = 0 (-1 to 1) [takes no wire] [only when by is facing, facing is direction]: for "facing" direction: how much the way goes to the right (x, y and z need not make a length of 1)
- dy = 1 (-1 to 1) [takes no wire] [only when by is facing, facing is direction]: for "facing" direction: how much it goes up
- dz = 1 (-1 to 1) [takes no wire] [only when by is facing, facing is direction]: for "facing" direction: how much it goes towards you
- spread = 45 (0 to 180) [takes no wire] [only when by is facing]: for "facing": how far from that way a face may turn and still count, in degrees
- above = 0.5 (0 to 1) [takes no wire] [only when by is mask]: for "mask": a face counts where the mask is above this
- part = 0.5 (0 to 1) [takes no wire] [only when by is random]: for "random": how many of the faces, as a part
- seed = 1 (0 to 99) [takes no wire] [only when by is random or code]: for "random" (and rand in "code"): another seed, other faces
- name = "" (text) [only when by is name]: for "name": the object or group of the file (as in the file, not upper or lower case)
- x = 50 (-100 to 200) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": the middle, in % of the width of the canvas
- y = 50 (-100 to 200) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": the middle, in % of the height (0 the top)
- z = 0 (-200 to 200) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": how far towards you, in % of the canvas height
- width = 40 (0 to 400) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": how wide, in % of the canvas height
- height = 40 (0 to 400) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": how tall
- depth = 40 (0 to 400) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": how deep
- turn = 0 (-360 to 360) [takes no wire] [only when by is box or sphere]: for "box" and "sphere": turned around the upright axis, in degrees
- every = 2 (1 to 1000) [takes no wire] [only when by is index]: for "index": one face of every so many, by the number of the face (2: every other)
- offset = 0 (0 to 1000) [takes no wire] [only when by is index]: for "index": which one of those, from 0
- first = 0 (0 to 1000000) [takes no wire] [only when by is index]: for "index": the number of the first face that may count
- last = 1000000 (0 to 1000000) [takes no wire] [only when by is index]: for "index": the number of the last face that may count
- smallest = 0 (0 to 10000) [takes no wire] [only when by is size]: for "size": the smallest area that counts, in square % of the canvas height (a face 10 by 10 is 100)
- largest = 100 (0 to 10000) [takes no wire] [only when by is size]: for "size": the largest area that counts
- code = "P.y > 0.0 && N.y > 0.5" (text) [only when by is code]: for "code": one line of WGSL that is true for the faces to choose. P is the middle of the face (in % of the canvas height from its middle; x to the right, y up, z towards you), N the way it faces, face its number and i that of the triangle (u32: face % 3u == 0u), area its size in square %, rand a chance from 0 to 1 per face (by "seed"), object the number of its object, uv its place on its picture, t the seconds. && is and, || or, ! not
- within = "" (text): only among the faces of this group (empty: all faces): every other "top" of a Poly Extrude
- invert = "off" (one of off | on): "on": the faces that are not chosen (within "within")
- then = "group" (one of group | keep | delete): "group": they are put in the group "called" and nothing else changes. "keep": only they are left. "delete": they are gone
- called = "" (text) [only when then is group]: for "group": its name, for the nodes after it ("only" on name). Empty: the group by its number below
- bit = 1 (1 to 32) [takes no wire] [only when then is group, called is ]: for "group" without a name: which group, 1 to 32
- mode = "add" (one of replace | add | subtract | intersect) [only when then is group]: for "group": "replace" the group is the faces chosen, "add" they join those already in it, "subtract" they leave it, "intersect" only those in it and chosen stay

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"called":"chosen","mode":"replace"}

## Used in (4, the recipes and the smallest first)
- example "Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group"
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
