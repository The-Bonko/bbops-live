# A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops

Catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops. A demo of 31 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsparks
The graph as JSON: https://bbops.live/library/graphs/example-sparks.json

## Nodes
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- canvas: Canvas. The size of the canvas as numbers: "width" and "height" in pixels (the pixels the other sliders count in), "aspect" is the width over the…
- math (× 4): Math. Combines two fields.
- pointer (× 2): Pointer. The mouse or a finger as numbers.
- pointhits: Point Hits. Says when points touch a shape, between Points Begin and Points End: the coins a player picks up, the bullets that reach an enemy, the…
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- playsound: Play Sound. Plays a short sound every time "source" fires: the click of a Button, a cue of a Director, an Event, the "hit" of Point Hits.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- event: Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- restart: Restart. Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event).
- pagein: Page In. A number that the page gives, the counterpart of Event Out: an HTML menu, the back button of the browser or the buttons of a kiosk.
- eventout: Event Out. Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name,…
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- colour (× 2): Colour. One colour, the same everywhere.
- blend (× 5): Blend. Lays b on top of a.
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
