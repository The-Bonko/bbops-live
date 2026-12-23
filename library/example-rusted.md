# Weathering: iron letters that rust while you look

Iron letters that rust while you look. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Frusted
The graph as JSON: https://bbops.live/library/graphs/example-rusted.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- weathering: Weathering. Rust that starts at the edges of a shape and runs down it in streaks, lit.
