# meshmirror: Mesh Mirror
Shelf: Points

Mirrors a mesh over the planes of X, Y and Z through a point, any of them at once (two, four or eight copies), or over a plane of its own. Model one half, or a quarter, and the rest follows as you change it, live. The mirrored triangles face outwards as the originals do, with their normals mirrored, and are in the group "mirror" (its name under Writes groups). "weld" puts the corners near a plane onto it on both sides, so the seam is closed and the light runs smoothly over it; the corners stay two (a weld into one is a cook: a Mesh Compact after it). With "only" it mirrors the faces of one group alone. What crosses a plane is mirrored as it is: cut it first, or let "weld" close a seam that touches.

## In
- mesh (mesh): the triangles: the "mesh" of a Shape 3D, an Extrude, a Mesh In or another mesh node
- every slider with a number, as "p:<name>", but turn, tilt, bit

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- plane = "axes" (one of axes | own): "axes": over the planes of X, Y and Z through the point below, those that are on. "own": over one plane through the point, turned by "turn" and "tilt"
- x = "on" (one of on | off) [only when plane is axes]: mirror left to right (over the plane upright through the point, across the canvas)
- y = "off" (one of on | off) [only when plane is axes]: mirror top to bottom
- z = "off" (one of on | off) [only when plane is axes]: mirror front to back (towards you and away)
- turn = 0 (-360 to 360) [takes no wire] [only when plane is own]: for "own": the way the plane faces, around the upright axis, in degrees (0: as X)
- tilt = 0 (-90 to 90) [takes no wire] [only when plane is own]: for "own": how far the way it faces tips up or down, in degrees
- keep = "on" (one of on | off): "on": the mesh as it comes in and its mirror. "off": only what is mirrored
- px = 50 (-100 to 200): where the planes go through, in % of the canvas width
- py = 50 (-100 to 200): in % of the canvas height
- pz = 0 (-400 to 400): in % of the canvas height, above 0 towards you
- distance = 0 (-200 to 200): how far each plane is moved from the point along the way it faces, in % of the canvas height (as the distance of Houdini's Mirror)
- weld = 0 (0 to 10): corners nearer to a plane than this (in % of the canvas height) are put on it, on both sides, and their smooth normals lie along it: the seam closes. 0 leaves them
- flipuv = "off" (one of off | on): "on": a mirrored triangle has its picture mirrored too (u becomes 1 - u), so a word on it reads backwards as in a mirror. "off": the same picture, read the right way
- only = "all" (one of all | group | name): "all": every face. "name": only the faces of the group "named" (made by a Mesh Group, or by a node itself: "top" and "side" of a Poly Extrude, "front", "back", "bevel" and "side" of a Bevel Extrude, "cut" of a Boolean, "caps" of a Revolve or Sweep). "group": only those of a group by its number, 1 to 32
- bit = 1 (1 to 32) [takes no wire] [only when only is group]: which group, 1 to 32 (as a Mesh Group says it)
- named = "" (text) [only when only is name]: the name of the group: one a node before it makes (the list) or a Mesh Group wrote
- writes_mirror = "mirror" (text): the name of the group of the mirrored copies, for the nodes after it ("only" on name). Rename it (say "mirror2" for a second one in a chain) or leave it empty to write no group
