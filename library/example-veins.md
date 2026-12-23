# Veins: points that follow their own trail into veins

Points that follow their own trail into veins. A demo of 7 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fveins
The graph as JSON: https://bbops.live/library/graphs/example-veins.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointcode: Point Code. Your own lines of WGSL for every point, like a wrangle.
- pointsend: Points End. The end of a block for points.
- pointfield: Points to Field. Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they…
- trail: Trail. Remembers what came in and lets it fade.
- rampgen: Ramp. One ramp, as a picture or as a map.
