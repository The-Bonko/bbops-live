# Cards you can grab and throw

Every card is a point in a block, laid out by a Point Pattern; the Text with its rows of the Table in "data" goes into "type" of the Render Type, which puts a card on each point. A Point Grab takes hold of the card under the hand and lets it go with the speed it had; "glide" is how many seconds it flies on before the heavy drag of the Points End stops it, so a thrown card slides through the others, which the Point Relax pushes aside. The Render Type draws the cards and makes them lean and give as they move.

Open it: https://bbops.live/studio/?open=recipe%2FCards%20you%20can%20grab%20and%20throw
The graph as JSON: https://bbops.live/library/graphs/recipe-cards-you-can-grab-and-throw.json

## Nodes
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pattern: Point Pattern. Makes points in a pattern.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointgrab: Point Grab. Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
