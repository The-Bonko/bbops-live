# A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit

Run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit. A demo of 42 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fdodge
The graph as JSON: https://bbops.live/library/graphs/example-dodge.json

## Nodes
- controls: Controls. Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side,…
- shape (× 3): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- canvas: Canvas. The size of the canvas as numbers: "width" and "height" in pixels (the pixels the other sliders count in), "aspect" is the width over the…
- math (× 6): Math. Combines two fields.
- event (× 2): Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- pointhits: Point Hits. Says when points touch a shape, between Points Begin and Points End: the coins a player picks up, the bullets that reach an enemy, the…
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- counter (× 2): Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- playsound: Play Sound. Plays a short sound every time "source" fires: the click of a Button, a cue of a Director, an Event, the "hit" of Point Hits.
- pointer: Pointer. The mouse or a finger as numbers.
- key: Key. One key of the keyboard.
- restart: Restart. Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event).
- pagein: Page In. A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk.
- eventout: Event Out. Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name,…
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- colour (× 3): Colour. One colour, the same everywhere.
- blend (× 6): Blend. Lays b on top of a.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
