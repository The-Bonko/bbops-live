# Figure as splats: a modelled figure drawn by a ray through every pixel, or as discs on its skin

A modelled figure drawn by a ray through every pixel, or as discs on its skin. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsplatfigure
The graph as JSON: https://bbops.live/library/graphs/example-splatfigure.json

## Nodes
- subnet: Subnet. A graph inside a node.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- shade (× 2): Shade. Lights what has depth.
- volumesplats: Volume to Splats. The skin of a volume as small opaque discs (splats): wherever the skin passes a cell of a box, one disc lies on it, facing the way the…
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- scenes: Scenes. Shows one scene out of up to 8 and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene.
