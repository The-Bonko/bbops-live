# meshtopoints: Mesh to Points
Shelf: Points

A point on every face, every corner or every edge of a mesh, live: with the normal there, the colour of the mesh, and the number of the face and its groups as @face and @group (for a Point Code, a Point Value or a Falloff by name). "faces": the middle of every face (a quad is one face). "corners": every corner of every face, once per face (a corner that four faces share gives four points, as the vertices of a mesh do). "edges": the middle of every edge, once on a closed mesh (on an open border about half of them). Put a Copy to Points behind it to stand something on every face or corner, or a Render Points to see them. For points spread over the surface, Scatter on Surface.

## In
- mesh (mesh): the mesh: a Shape 3D, an Extrude, a Poly Extrude, any mesh node
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- on = "faces" (one of faces | corners | edges): where the points go: the middle of every face, every corner of every face, or the middle of every edge
- size = 3 (0.5 to 100): radius of a point, in pixels
- colours = "mesh" (one of mesh | own): "mesh": the colour of the mesh there, "own": "colour" for all
- colour = [1,1,1] (a list of 3): for "own": the colour of every point; for "mesh": times this
