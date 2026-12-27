# pointbuttons: Point Buttons
Shelf: Input

Makes a button of every point: one node for three buttons or thirty. Wire a Point Pattern into "points" and a Shape into "area", and wire the same Shape into the "stamp" of a Render Points (shape "stamp") behind this node: the Shape is then drawn at every point, and that is also where the pointer is felt. Every point gets numbers of its own, by name: "hover" (glides from 0 to 1), "on" (swings to 1 like a spring) and "press" (1 while the button is held down). The knobs under Look use them right here; a Point Style behind this node can do more with them. "chosen" is the number of the button that was clicked last (the first is 0, -1 is none), "click" is the seconds since the last click on any button. Without an "area" a button is a disc of the size of its point. At most 256 buttons.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): where the buttons are: a Point Pattern
- area (mono) "mask": the shape of one button: the square in the middle of this picture lies on every point, as the "stamp" of Render Points does
- every slider with a number, as "p:<name>"

## Out
- out (points)
- chosen (value)
- click (value) "event"

## Sliders (name = start value, range)
- mode = "one" (one of one | each): "one" is a menu: the button you click is on and the others go off. "each" lets every button flip by itself
- trigger = "click" (one of click | hover): what chooses a button: "click" needs a click, "hover" chooses the button under the pointer as soon as it is there (and keeps it when the pointer leaves). "chosen" and "click" follow it; "click" is then the seconds since the choice changed. Used by mode "one"
- start = -1 (-1 to 255): the button that is on at the start (the first is 0); -1 is none
- reach = 1 (0.1 to 4): how far around a point the pointer is felt: 1 is the size of the point (give it the "scale" of the Render Points)
- threshold = 0.5 (0.01 to 1): how much of "area" counts as inside
- glide = 0.25 (0.05 to 5): seconds for "hover" to glide to 0 or 1
- spring = 0.35 (0.05 to 5): about how many seconds "on" takes to swing to its new place
- bounce = 0.6 (0 to 1): 0 arrives without swinging, 1 swings for a long time
- grow = 0.15 (-1 to 2): how much larger a point is under the pointer (0.15 is 15%)
- dip = 0.1 (-1 to 1): how much smaller it is while it is pressed
- swell = 0 (-1 to 2): how much larger it is while it is on
- colour = [1,0.55,0.25] (a list of 3): the colour of a point that is on
- tint = 1 (0 to 1): how much of that colour a point that is on takes
