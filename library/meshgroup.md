# meshgroup: Mesh Group
Shelf: Points

Chooses faces of a mesh: those that face a way ("facing": the tops of a world, the front of a title), where a mask is light, at random, or by the name of an object of a file. "then" puts them in a group (a Poly Extrude or a Mesh Color with "only" on group works on them alone), keeps only them, or deletes them. A quad (two triangles) is chosen as one face.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- mask (mono): for "by" mask: which faces, where it is above "above", read at the middle of each face
- no slider takes a wire

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- by = "facing" (one of facing | mask | random | name): how faces are chosen
- facing = "up" (one of up | down | left | right | front | back) [only when by is facing]: for "facing": which way (front is towards you)
- spread = 45 (0 to 180) [takes no wire] [only when by is facing]: for "facing": how far from that way a face may turn and still count, in degrees
- above = 0.5 (0 to 1) [takes no wire] [only when by is mask]: for "mask": a face counts where the mask is above this
- part = 0.5 (0 to 1) [takes no wire] [only when by is random]: for "random": how many of the faces, as a part
- seed = 1 (0 to 99) [takes no wire] [only when by is random]: for "random": another seed, other faces
- name = "" (text) [only when by is name]: for "name": the object or group of the file (as in the file, not upper or lower case)
- invert = "off" (one of off | on): "on": the faces that are not chosen
- then = "group" (one of group | keep | delete): "group": they are put in group "bit" and nothing else changes. "keep": only they are left. "delete": they are gone
- bit = 1 (1 to 32) [takes no wire] [only when then is group]: for "group": which group, 1 to 32

## Used in
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
