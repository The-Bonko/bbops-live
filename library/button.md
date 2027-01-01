# button: Button
Shelf: Input

An area that feels the pointer, as a button. Wire a Shape (or the letters of a Text) into "area". "hover" glides from 0 to 1 while the pointer is over it, "on" flips with every click and swings there like a spring, "down" is 1 while it is pressed and "click" is the seconds since the last click (wire that into a Counter or an Event Out). Dive in to see the small nodes it is made of. With "mode: plain" it only feels: nothing glides or swings, "hover" is 0 or 1, and "on" gives nothing. With a place wired into "place" (the "pos" of Controls, a tracker) it is a trigger area: it feels that place instead of the pointer, and "click" fires when the place comes in; "hover" glides as the place comes and goes.

## In
- area (mono) "mask": the area: a Shape, the letters of a Text
- place (vector): a trigger area: a place from 0 to 1 (y downwards) that it feels instead of the pointer, as the "pos" of Controls. Then "hover" is 1 while the place is inside the area (it glides there in mode "button"), and "click" is the seconds since it came in
- every slider with a number, as "p:<name>"

## Out
- hover (value)
- down (value)
- click (value) "event"
- on (value)

## Sliders (name = start value, range)
- mode = "button" (one of button | plain): "button" glides and remembers whether it is on; "plain" only says what the pointer does, for when you build the rest yourself
- threshold = 0.5 (0.01 to 1): for "plain": how much of the area counts as inside
- wait = 0 (0 to 600): for "plain": seconds after a click in which a new one does not count, so what a click starts can play to its end
- glide = 0.25 (0.05 to 5): seconds for "hover" to glide to 0 or 1
- spring = 0.35 (0.05 to 5): about how many seconds "on" takes to swing to its new place
- bounce = 0.6 (0 to 1): 0 arrives without swinging, 1 swings for a long time

## Used in (6, the recipes and the smallest first)
- recipe "A button that reacts"
- recipe "A trigger area"
- example "Director: hover and click the button, it opens and springs back (a small state machine)"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "Cracks: break through a palette of glass"
