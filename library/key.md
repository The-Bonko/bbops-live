# key: Key
Shelf: Input

One key of the keyboard. "held" is 1 while it is down, "age" is the seconds since it was last pressed (wire it into a Toggle or a Counter). "any" is every key. The canvas must have the focus: in the studio switch on Play (M) and click the canvas.

## In
- nothing

## Out
- held (value)
- age (value) "event"

## Sliders (name = start value, range)
- key = "space" (one of any | space | enter | left | right | up | down | shift | w | a | s | d): which key; "any" is every key

## Used in (5, the recipes and the smallest first)
- recipe "A key that lights it up"
- recipe "A game round"
- recipe "The camera follows and shakes"
- example "Kinetic type: three arrangements of one word, without keys"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
