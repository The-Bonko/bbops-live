# Caustics: the light that one glass ring bends together, on orange

The light that one glass ring bends together, on orange. A demo of 16 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcaustics
The graph as JSON: https://bbops.live/library/graphs/example-caustics.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface (× 2): Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- surface: Surface. Gives a surface a look of its own, for a Shade that lights several surfaces together.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
- pointer: Pointer. The mouse or a finger as numbers.
- math (× 2): Math. Combines two fields.
- follow (× 2): Follow. A number that follows the number coming in, with a delay.
