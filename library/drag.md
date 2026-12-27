# drag: Drag
Shelf: Input

A number you move by hand: dragging moves "x" and "y" as far as the pointer moves (times "gain"), letting go throws it on, and it slows down over "glide" seconds. "weight" makes it heavy: it comes after the hand and overshoots a little. "back" swings it home to "rest" once it is let go. Wire "x" into the "turn" of a shape to spin it by hand. "held" is 1 while it is held, "tap" the seconds since a click that did not drag (a drag is not a click), "speed" how fast it moves. With "area" wired only a press inside it takes hold.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- area (mono) "mask": where a press takes hold (the "mask" of a Shape, the letters of a Text); everywhere when nothing is wired
- every slider with a number, as "p:<name>"

## Out
- x (value)
- y (value)
- held (value)
- tap (value) "event"
- speed (value)

## Sliders (name = start value, range)
- gain = 1 (-10000 to 10000): how much a drag over the whole height of the canvas adds: 1 counts in canvas heights, 360 turns a shape once round
- weight = 0.2 (0 to 1): 0 sticks to the hand; more is heavier: it follows a moment later and overshoots a little
- glide = 0.8 (0 to 10): after a throw: about how many seconds it keeps going. 0 stops at once
- back = 0 (0 to 10): after letting go: about how many seconds it takes to swing home to "rest". 0 stays where it was left
- rest = 0 (-10000 to 10000): where it starts, and where "back" brings it
- axes = "both" (one of both | x | y): which way a drag counts: "x" leaves "y" at "rest"
