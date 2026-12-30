# Collect with a hit

The coins are points in a block, and a Point Hits feels which of them the ball touches: that one dies, and "count" is the score the Text writes. Steer with the arrows or W A S D (switch on Play and click the canvas). "then" on the Point Hits can also push a point away, or only mark it for a Point Style.

Open it: https://bbops.live/studio/?open=recipe%2FCollect%20with%20a%20hit
The graph as JSON: https://bbops.live/library/graphs/recipe-collect-with-a-hit.json

## Nodes
- controls: Controls. Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side,…
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointhits: Point Hits. Says when points touch a shape, between Points Begin and Points End: the coins a player picks up, the bullets that reach an enemy, the…
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend (× 2): Blend. Lays b on top of a.
