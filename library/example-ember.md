# Volumes: a glowing ball inside a dark cloud

A glowing ball inside a dark cloud. A demo of 19 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fember
The graph as JSON: https://bbops.live/library/graphs/example-ember.json

## Nodes
- shape3d (× 3): Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- cloud (× 2): Cloud. Fills a volume with smoke that stands still: thick inside, with a soft edge that a noise in space makes billow.
- volumecombine: Volume Combine. Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the…
- smoke3d: Smoke 3D. Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises,…
- volumedetail: Volume Detail. Gives a coarse smoke fine structure: a noise eats wisps out of its edges, puts grain in its thick parts and pushes it about.
- volumecache: Volume Cache. Keeps a volume in a box of cells, worked out once per picture, so what reads it often (a Volume Surface, many points that collide) does…
- volumerender: Volume Render. Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a…
- glow (× 2): Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- tonemap: Tone Map. Brings light that is brighter than white back into the picture, the way film does: bright parts roll off softly and keep their colour,…
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc (× 2): Light. A lamp.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- colour: Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
