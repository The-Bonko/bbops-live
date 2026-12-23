# Rays: a gold ring in a photo studio

A gold ring in a photo studio. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fgold
The graph as JSON: https://bbops.live/library/graphs/example-gold.json

## Nodes
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- studiolight: Studio Light. A light studio as a panorama, made without a picture: a soft box, two strips, a ring of light or a sky with a low sun.
- shade: Shade. Lights what has depth.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
- pointer: Pointer. The mouse or a finger as numbers.
- math (× 2): Math. Combines two fields.
- follow (× 2): Follow. A number that follows the number coming in, with a delay.
