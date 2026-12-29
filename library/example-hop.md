# A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score

Run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score. A demo of 30 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fhop
The graph as JSON: https://bbops.live/library/graphs/example-hop.json

## Nodes
- controls: Controls. Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side,…
- shape (× 4): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- button (× 2): Button. An area that feels the pointer, as a button.
- counter: Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- eventout (× 2): Event Out. Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name,…
- pagein: Page In. A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk.
- math (× 3): Math. Combines two fields.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- value: Value. One number, the same everywhere.
- colour (× 4): Colour. One colour, the same everywhere.
- mix (× 4): Mix. Blends from a to b.
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend (× 3): Blend. Lays b on top of a.
