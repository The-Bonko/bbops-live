# Water: clear water that splashes into a blue dish, with the light it bends

Clear water that splashes into a blue dish, with the light it bends. A demo of 15 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fwaterfloor
The graph as JSON: https://bbops.live/library/graphs/example-waterfloor.json

## Nodes
- pattern3d: Point Pattern 3D. Makes points in a shape in space: a sphere, a grid with layers, a helix, or spread at random in a box or a ball.
- shape3d (× 3): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- volumesurface (× 2): Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- volumecombine (× 3): Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- pointstodensity: Points to Density. Counts how many points are where, and gives that as a volume: where many points are close together it is thick, where there are few it is…
- shade: Shade. Lights what has depth.
