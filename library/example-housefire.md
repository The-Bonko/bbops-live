# Volumes: the fire in house colours

The fire in house colours. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fhousefire
The graph as JSON: https://bbops.live/library/graphs/example-housefire.json

## Nodes
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- smoke3d: Smoke 3D. Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises,…
- volumedetail: Volume Detail. Gives a coarse smoke fine structure: a noise eats wisps out of its edges, puts grain in its thick parts and pushes it about.
- volumecache: Volume Cache. Keeps a volume in a box of cells, worked out once per picture, so what reads it often (a Volume Surface, many points that collide) does…
- volumerender: Volume Render. Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a…
- tonemap: Tone Map. Brings light that is brighter than white back into the picture, the way film does: bright parts roll off softly and keep their colour,…
- convert: Convert. Turns one type into another.
- rampgen: Ramp. One ramp, as a picture or as a map.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- lightsrc: Light. A lamp.
