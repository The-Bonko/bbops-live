# The music as a landscape of lines

The music as a landscape of lines. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsoundscape
The graph as JSON: https://bbops.live/library/graphs/example-soundscape.json

## Nodes
- audioin: Audio In. A sound file as input.
- spectrum: Spectrum. The sound as a field: from left to right the frequencies (low to high, as the ear hears them), from top to bottom the last seconds, now at…
- blur: Blur. Softens the input.
- pattern: Point Pattern. Makes points in a pattern.
- math (× 2): Math. Combines two fields.
- effector: Point Effector. Changes points with pictures: each point reads the inputs at its own place.
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
