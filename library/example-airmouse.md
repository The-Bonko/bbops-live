# Hand Tracker: a light that you hold between your fingers

A light that you hold between your fingers. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fairmouse
The graph as JSON: https://bbops.live/library/graphs/example-airmouse.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- handtracker: Hand Tracker. Finds hands in a picture and gives their joints as points.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- follow: Follow. A number that follows the number coming in, with a delay.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- blend (× 2): Blend. Lays b on top of a.
