# Only the first click, or one later

The Event lets only the first click through ("once"); set "mode" to delay and it comes half a second later, to every and only every second one counts. A click is an age that falls back to 0, so the Toggle turns over when one gets through.

Open it: https://bbops.live/studio/?open=recipe%2FOnly%20the%20first%20click%2C%20or%20one%20later
The graph as JSON: https://bbops.live/library/graphs/recipe-only-the-first-click-or-one-later.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- event: Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- toggle: Toggle. Flips between 0 and 1 each time something happens.
- timefilter: Time Filter. Smooths a picture or a number over time: every place follows what comes in with a delay.
- shape: Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
