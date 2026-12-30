# The camera follows and shakes

The ball is steered and the Transform zooms in 1.6 times; the Time Filters glide after it on a spring and the Math keeps the view inside the room (30% each way at 1.6). Space shakes it: the Envelope is how hard, the sine how fast. For a Camera of points, wire the same into its sliders.

Open it: https://bbops.live/studio/?open=recipe%2FThe%20camera%20follows%20and%20shakes
The graph as JSON: https://bbops.live/library/graphs/recipe-the-camera-follows-and-shakes.json

## Nodes
- controls: Controls. Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side,…
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- math (× 3): Math. Combines two fields.
- timefilter (× 2): Time Filter. Smooths a picture or a number over time: every place follows what comes in with a delay.
- key: Key. One key of the keyboard.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
