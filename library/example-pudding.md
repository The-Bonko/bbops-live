# Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer

Letters of jelly that drop, wobble and give way to a ball under the pointer. A demo of 13 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpudding
The graph as JSON: https://bbops.live/library/graphs/example-pudding.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointer: Pointer. The mouse or a finger as numbers.
- screento3d: Screen to 3D. Where a place on the screen lies in space: a ray from the Camera through "pos", and where it lands.
- shape3d (× 2): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- fluid3d: Fluid 3D. Turns points into water that moves in space: it falls, splashes, flows around things and comes to rest.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- fluidsurface: Fluid Surface. Makes one liquid skin out of points: water, paint, goo.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
