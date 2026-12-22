# Music as the grooves of a record

Music as the grooves of a record. A demo of 12 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fgrooves
The graph as JSON: https://bbops.live/library/graphs/example-grooves.json

## Nodes
- audioin: Audio In. A sound file as input.
- spectrum: Spectrum. The sound as a field: from left to right the frequencies (low to high, as the ear hears them), from top to bottom the last seconds, now at…
- stripes: Line Pattern. Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a…
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- polar: Polar. "unwrap" lays a ring of the input out as a rectangle (the angle runs along the width, the distance from the middle up the height, so the…
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- math (× 4): Math. Combines two fields.
- rampgen: Ramp. One ramp, as a picture or as a map.
