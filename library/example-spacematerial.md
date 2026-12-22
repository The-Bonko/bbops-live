# Blend Space: one ring between five materials

One ring between five materials. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fspacematerial
The graph as JSON: https://bbops.live/library/graphs/example-spacematerial.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- blendspace: Blend Space. States as points on a plane, and where "pos" is, a weight for each: together always 1.
- colour: Colour. One colour, the same everywhere.
- shape3d: Shape 3D. A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup.
- volumesurface: Volume Surface. Shows the surface of a volume: one ray per cell walks to it.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- lightsrc: Light. A lamp.
- shade: Shade. Lights what has depth.
- blend: Blend. Lays b on top of a.
- rampgen: Ramp. One ramp, as a picture or as a map.
