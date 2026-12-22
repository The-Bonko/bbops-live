# Mesh In: a model of your own in the light

A model of your own in the light. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Favocado
The graph as JSON: https://bbops.live/library/graphs/example-avocado.json

## Nodes
- meshin: Mesh In. A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc (× 2): Light. A lamp.
- shade: Shade. Lights what has depth.
