# Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to

A card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to. A demo of 13 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fowncards
The graph as JSON: https://bbops.live/library/graphs/example-owncards.json

## Nodes
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- links: Links. Joins points in pairs: every point to the next one, to one hub, to the rows a column of a Table names, or to its nearest neighbours.
- view: View. The view of a flat world that is larger than the canvas: a swarm of cards, a map, a wall.
- pointer: Pointer. The mouse or a finger as numbers.
- linkfocus: Link Focus. Says for every point how near it is, along the links, to the point that is pointed at, as a number under the name "focus": 1 for that…
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- linklines: Link Lines. Draws the links of a Links node between points as they are now: for every link a row of points along a curve from one point to the other,…
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- blend: Blend. Lays b on top of a.
