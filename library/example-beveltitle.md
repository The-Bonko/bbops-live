# A title with a round bevel and a tube cut through it, cooked as polygons

A title with a round bevel and a tube cut through it, cooked as polygons. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fbeveltitle
The graph as JSON: https://bbops.live/library/graphs/example-beveltitle.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- trace: Trace. The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too.
- bevelextrude: Bevel Extrude. Makes curves a solid with a round bevel on both faces, as a title in Cinema 4D: an SVG logo, the outlines of a Trace of a Text, or any…
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- boolean: Boolean. Cuts one mesh out of another, joins them, or keeps what they share, with sharp edges where they meet: a title with a tube cut through it,…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
