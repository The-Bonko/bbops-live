# Point Tracker and Corner Pin: a poster that sticks to a wall that moves

A poster that sticks to a wall that moves. A demo of 13 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ftrackpin
The graph as JSON: https://bbops.live/library/graphs/example-trackpin.json

## Nodes
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- cornerpin (× 2): Corner Pin. Puts a picture in perspective, with its corners on four points: a poster on a wall, a screen in a film.
- lfo (× 2): Oscillator. A number that goes up and down between "min" and "max", again and again.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- pointtracker: Point Tracker. Puts points on details of a picture and keeps them there.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- colour (× 2): Colour. One colour, the same everywhere.
- blend (× 2): Blend. Lays b on top of a.
