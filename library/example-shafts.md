# Shafts: light from behind the letters, found in the picture

Light from behind the letters, found in the picture. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fshafts
The graph as JSON: https://bbops.live/library/graphs/example-shafts.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- fog: Fog. Air you can see, between the camera and what stands in the picture.
