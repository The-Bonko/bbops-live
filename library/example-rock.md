# Displace: a ball becomes a rock, in three steps

A ball becomes a rock, in three steps. A demo of 17 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Frock
The graph as JSON: https://bbops.live/library/graphs/example-rock.json

## Nodes
- shape3d (× 4): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumedisplace (× 2): Volume Displace. Pushes the surface of a solid in and out: with a noise in space a ball becomes a rock and letters start to wave, and with a picture or a…
- volumecombine (× 3): Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface (× 2): Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- noise: Noise. Soft noise between 0 and 1.
- map: Map. Lays a texture on a surface, so it stays in place when the camera moves.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
