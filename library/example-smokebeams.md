# Fog and smoke: a cloud that drifts through the beams and cuts them

A cloud that drifts through the beams and cuts them. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsmokebeams
The graph as JSON: https://bbops.live/library/graphs/example-smokebeams.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- cloud: Cloud. Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow.
- lightsrc (× 2): Light. A lamp.
- shade: Shade. Lights what has depth.
- volumerender: Volume Render. Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a…
- fog: Fog. Air you can see, between the camera and what stands in the picture.
