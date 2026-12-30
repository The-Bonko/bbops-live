# A game round

The Director has three states: space goes from start to play, 20 seconds later it is the end, and space at the end starts everything again (Restart: points, counters and values back to their start; a value with "keep", a highscore, stays). The Math counts the 20 seconds down while it plays. Lives are a Counter that starts at 3 and adds -1 on a hit, into "b" of the Director with "play > end when b < 0.5".

Open it: https://bbops.live/studio/?open=recipe%2FA%20game%20round
The graph as JSON: https://bbops.live/library/graphs/recipe-a-game-round.json

## Nodes
- key: Key. One key of the keyboard.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- event: Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- restart: Restart. Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event).
- math: Math. Combines two fields.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
