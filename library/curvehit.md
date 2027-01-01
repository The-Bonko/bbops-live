# curvehit: Curve Hit
Shelf: Curves

Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map. The shape under the pointer grows or takes a colour here, and everything else gets it as a number: "hover" glides to 1 while the pointer is over any of them, "which" is the number of the one under it (the first is 0, -1 is none), "chosen" the one that was clicked last, and "click" the seconds since. It is tested on the lines themselves, so the edge is exact, and in the same moment. Wire "click" into a Toggle or a Director, "which" into a Scenes. In the studio, switch on Play (M) so that the canvas gets the mouse.

## In
- curves (curves): the curves that feel the pointer
- every slider with a number, as "p:<name>", but first

## Out
- out (curves)
- hover (value)
- down (value)
- click (value) "event"
- which (value)
- chosen (value)

## Sliders (name = start value, range)
- part = "each copy" (one of each copy | each shape | everything): what counts as one: a copy of a Curve Duplicate (or a piece of a Curve Trim) with all its shapes, every shape by itself, or all together as one button
- grow = 1.08 (0 to 5): how large the one under the pointer gets: 1 stays as it is
- tint = 0 (0 to 1): how much it takes on "colour"
- colour = [0.87,1,0.46] (a list of 3): the colour it takes on
- time = 0.25 (0 to 5): the seconds it takes to get there, and back
- stay = "off" (one of off | on): "on": the one that is chosen keeps this look
- again = "keeps" (one of keeps | lets go): what a second click on the same one does
- beside = "keeps" (one of keeps | lets go): what a click beside all of them does
- first = -1 (-1 to 4096) [takes no wire]: the one that is chosen at the start: the first is 0, -1 is none
- reach = 0 (0 to 200): how many pixels beside a shape still count: larger is easier for a finger

## Used in (2, the recipes and the smallest first)
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
