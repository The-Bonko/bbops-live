# Point Switch: a headline that sets itself anew on every tap

A headline that sets itself anew on every tap. A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Flayouts
The graph as JSON: https://bbops.live/library/graphs/example-layouts.json

## Nodes
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- counter: Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- pointswitch: Point Switch. One of up to four sets of points, by a number: 0 is "a", 1 is "b", 2 is "c", 3 is "d", and past the last one it starts again, so a Counter…
- pointdelay: Point Delay. Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as…
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- colour: Colour. One colour, the same everywhere.
- blend: Blend. Lays b on top of a.
