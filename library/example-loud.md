# A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB

A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB. A demo of 18 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Floud
The graph as JSON: https://bbops.live/library/graphs/example-loud.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- trace: Trace. The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too.
- bevelextrude: Bevel Extrude. Makes curves a solid with a round bevel on both faces, as a title in Cinema 4D: an SVG logo, the outlines of a Trace of a Text, or any…
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- boolean: Boolean. Cuts one mesh out of another, joins them, or keeps what they share, with sharp edges where they meet: a title with a tube cut through it,…
- audioin: Audio In. A sound file as input.
- spectrum: Spectrum. The sound as a field: from left to right the frequencies (low to high, as the ear hears them), from top to bottom the last seconds, now at…
- polyextrude: Poly Extrude. Pushes every face of the mesh out along the way it faces, with walls around it: the panels of a sci-fi box, a title whose faces pulse, a…
- meshcolor: Mesh Color. Colours the corners of a mesh by a picture or a field wired into "color", read where each corner is: on the canvas (front), by the uv of…
- meshout: Mesh Out. Saves the mesh that comes in as a file for another program: GLB (glTF, with colours, normals and uv, for Blender, Cinema 4D, a web page or…
- extrude: Extrude. Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- volumetopoints: Volume to Points. Points in a volume, or on its surface, live: as many tries as "count" in a box (tab Box), and those inside the shape are kept ("inside"),…
- pointstovolume: Points to Volume. Makes a volume out of points, kept in a box of cells.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh: Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
