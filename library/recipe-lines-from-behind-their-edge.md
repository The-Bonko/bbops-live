# Lines from behind their edge

Every line comes up from below and is only seen inside its own line, as from behind an edge: "clip" of the Render Type is on "line". The Stagger gives every line its moment (together: line), the Point Style says how far below it starts. "band" is how high the line is that the letters show in.

Open it: https://bbops.live/studio/?open=recipe%2FLines%20from%20behind%20their%20edge
The graph as JSON: https://bbops.live/library/graphs/recipe-lines-from-behind-their-edge.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stagger: Stagger. Gives every point its own moment: one after another they go from 0 to 1.
- pointstyle: Point Style. Reads one number of every point and makes a look of it.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
