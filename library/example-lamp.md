# Light: cut shapes under a lamp that follows the pointer

Cut shapes under a lamp that follows the pointer. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Flamp
The graph as JSON: https://bbops.live/library/graphs/example-lamp.json

## Nodes
- shape (× 4): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- math: Math. Combines two fields.
- blur: Blur. Softens the input.
- rampgen: Ramp. One ramp, as a picture or as a map.
- pointer: Pointer. The mouse or a finger as numbers.
- lightsrc (× 2): Light. A lamp.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
