# Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows

The lighthouse lights the trees, and every lamp throws sharp shadows. A demo of 17 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fislanddusk
The graph as JSON: https://bbops.live/library/graphs/example-islanddusk.json

## Nodes
- meshin (× 2): Mesh In. A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- rendermesh (× 2): Render Mesh. Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file.
- noise: Noise. Soft noise between 0 and 1.
- scatteronsurface: Scatter on Surface. Spreads points over the surface of a mesh: as many on a part as it is large, each with the normal of the surface where it lies and its…
- copytopoints: Copy to Points. Puts the mesh on every point: its triangles once for each point, moved to the point.
- lightsrc (× 4): Light. A lamp.
- glowlamps: Glow Lamps. The parts of a model that glow, as points: one at the middle of every part whose material gives light of itself (the emission of the…
- shade: Shade. Lights what has depth.
- fog: Fog. Air you can see, between the camera and what stands in the picture.
- objectpick (× 2): Object Pick. An object of a model that feels the pointer.
