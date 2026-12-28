# Cobbles: rows of tiles that bend around a word, laid along the flow of its outline

Rows of tiles that bend around a word, laid along the flow of its outline. A demo of 5 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fcobbles
The graph as JSON: https://bbops.live/library/graphs/example-cobbles.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- edgeflow: Edge Flow. The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing.
- tiles: Tile Pattern. Tiles in ten layouts: 1 inside a tile and 0 in the gaps.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- blend: Blend. Lays b on top of a.
