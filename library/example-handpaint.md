# Hand Tracker: paint in the air with your fingers, or with the mouse

Paint in the air with your fingers, or with the mouse. A demo of 20 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fhandpaint
The graph as JSON: https://bbops.live/library/graphs/example-handpaint.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- handtracker: Hand Tracker. Finds hands in a picture and gives their joints as points.
- pointer: Pointer. The mouse or a finger as numbers.
- counter (× 2): Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- button: Button. An area that feels the pointer, as a button.
- invert: Invert. One minus the input: what was 1 becomes 0.
- pointcode (× 3): Point Code. Your own lines of WGSL for every point, like a wrangle.
- rampgen (× 2): Ramp. One ramp, as a picture or as a map.
- livingpaint: Living Paint. A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio).
- renderpoints (× 2): Render Points. Draws points as a picture: every point a dot of its own size and colour.
- pattern: Point Pattern. Makes points in a pattern.
- blend (× 2): Blend. Lays b on top of a.
