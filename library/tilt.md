# tilt: Tilt
Shelf: Input

How far a phone or a tablet leans, -1 to 1 each way: "tilt" as a Vector (x to the right, y towards you), and "x" and "y" alone. Wire "tilt" into the "steer" of Controls to roll a ball by tilting, or x and y into the sliders of layers for a parallax. "range" is the lean in degrees that gives 1, "rest" the angle a phone is held at that counts as level. On an iPhone the visitor is asked once, at the first tap. Where there is no sensor (a computer, the studio) the pointer stands in for it, from the middle of the canvas.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- tilt (vector)
- x (value)
- y (value)

## Sliders (name = start value, range)
- range = 30 (5 to 90): how many degrees of lean give 1
- rest = 30 (-60 to 90): the angle forwards that a phone is held at, in degrees, that counts as level

## Used in (1, the recipes and the smallest first)
- recipe "Roll it by tilting"
