# Every third line the other way

The Point Attribute gives every third line -1 and the others 1, under the name "dir". The Point Style turns each letter by the clock times that number, so those lines turn back.

Open it: https://bbops.live/studio/?open=recipe%2FEvery%20third%20line%20the%20other%20way
The graph as JSON: https://bbops.live/library/graphs/recipe-every-third-line-the-other-way.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointattribute: Point Attribute. Writes a number of its own on every point, under a name you choose.
- time: Time. Seconds since the start.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
