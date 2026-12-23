# Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches

The canvas that is never finished, a word is painted, dries, pales and grows branches. A demo of 14 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Flivingpaint
The graph as JSON: https://bbops.live/library/graphs/example-livingpaint.json

## Nodes
- time: Time. Seconds since the start.
- math (× 3): Math. Combines two fields.
- text (× 2): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- switch: Switch. Passes one of its inputs on: 0 is a, 1 is b, 2 is c, 3 is d.
- pattern: Point Pattern. Makes points in a pattern.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pointcode: Point Code. Your own lines of WGSL for every point, like a wrangle.
- rampgen: Ramp. One ramp, as a picture or as a map.
- livingpaint: Living Paint. A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio).
- kernel: Kernel. Your own lines of WGSL, like a wrangle.
- lens: Lens. Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
