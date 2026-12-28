# smooth: Smooth
Shelf: Points

Makes a mesh round by Catmull-Clark: every face splits into quads and every corner moves towards the mean of those around it, levels times. Edges stay sharp where two faces meet at more than "hard" degrees, and open edges. So a box with its edges hard stays a box, and below "hard" it becomes a pebble. It is cooked in the background; a mesh from a live node is taken as a still copy.

## In
- mesh (mesh): the mesh to smooth: its faces (the quads of a Shape 3D) are kept as faces
- every slider with a number, as "p:<name>"

## Out
- mesh (mesh)

## Sliders (name = start value, range)
- levels = 2 (1 to 4): how many times: each one makes four times as many quads
- hard = 40 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so
