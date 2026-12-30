# A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays

Paint 80% of the wall in 20 seconds, then click to play again; the best stays. A demo of 24 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fpaintwall
The graph as JSON: https://bbops.live/library/graphs/example-paintwall.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- brush: Brush. Draws the way that points go, as strokes of a brush with hairs: thin where it is fast, and drier the further it goes.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- fieldmeasure: Measure. How much of a field there is inside a box: "covered" is the part of it above "above" (0 to 1, 0.8 is 80%), "mean" the average value and…
- math (× 4): Math. Combines two fields.
- event: Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- restart: Restart. Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event).
- pagein: Page In. A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk.
- eventout: Event Out. Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name,…
- colour (× 2): Colour. One colour, the same everywhere.
- blend (× 5): Blend. Lays b on top of a.
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
