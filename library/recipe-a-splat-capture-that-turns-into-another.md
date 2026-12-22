# A splat capture that turns into another

Two Splat In: a wave of the Stagger takes every splat of the first to its row in the second, and the Render Points draws them sorted, back to front. Choose your own captures in "src".

Open it: https://bbops.live/studio/?open=recipe%2FA%20splat%20capture%20that%20turns%20into%20another
The graph as JSON: https://bbops.live/library/graphs/recipe-a-splat-capture-that-turns-into-another.json

## Nodes
- splatin (× 2): Splat In. A Gaussian splat capture from outside (a .ply, .splat or .spz file you choose, or an address), as points: every splat a point with its…
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointblend: Point Blend. Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
