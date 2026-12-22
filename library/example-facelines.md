# Face Tracker: lines of light on your face, brighter when you open your mouth

Lines of light on your face, brighter when you open your mouth. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffacelines
The graph as JSON: https://bbops.live/library/graphs/example-facelines.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- facetracker: Face Tracker. Finds faces in a picture and gives their places as points.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- blend: Blend. Lays b on top of a.
