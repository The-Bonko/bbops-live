# math: Math
Shelf: Adjust

Combines two fields. With nothing wired into b it uses the number. "brighten" is a × (1 + b), "cut" is a × (1 − b), "mod" is what is left of a after the whole times b: with b = 3 a count runs 0, 1, 2, 0, 1, 2. Wire into c and d as well and the same operation goes on with them, so three Adds in a row are one. It takes Points as well: then it works on one number of every point ("on"), and "to" says where the answer goes. And it takes a volume: then it works on one row of it at every place in space ("on"), and "to" says which row gets the answer.

## In
- a (any): the first number or picture
- b (any): the number below when nothing is wired in
- c (any): a third one, combined in the same way (optional)
- d (any): a fourth one (optional)
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- the sliders value, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- von = "distance" (one of distance | density | heat | colour | age): A volume: which row of it the node works on, at every place in space. "distance": how far a place is from the surface, in % of the canvas height, below 0 inside. "density": how much there is, 1 inside (what a Noise gives as a volume). "heat": how hot it is. "colour": the colour of the shape. "age": how many seconds ago a place filled up, in a volume that comes out of a block (Block End) or a Volume Trail
- vto = "same" (one of same | distance | density | heat | colour | age): A volume: the row that gets the answer. "same" puts it back where it came from; another row leaves the one that was read as it is. A Ramp on "distance" to "colour" paints rings around a shape, a Remap on "distance" to "density" turns a solid into smoke
- on = "colour" (one of a | b | c | d | name | colour | opacity | size | x | y | height | speed | turn | age | row | random): Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". "turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point
- name = "value" (text): for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)
- unit = 100 (0.1 to 4000) [takes no wire] [only when on is size or x or y or height or speed]: how many pixels count as 1 for "on" (for "speed": pixels per second)
- to = "same" (one of same | a | b | c | d | name | colour | opacity | size | turn | push x | push y | push height | speed): Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), "push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point
- toname = "value" (text): for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name
- tounit = 100 (-4000 to 4000) [takes no wire] [only when to is push x or push y or push height or speed]: how many pixels 1 becomes for "to" (for "speed": pixels per second)
- op = "multiply" (one of add | subtract | multiply | divide | min | max | difference | power | brighten | cut | mod | expression): "expression" mixes the inputs the way you write it, for example (a + c) * d
- expr = "a + b * c" (text): the inputs a to d, t (seconds), aspect (the width of the canvas over its height), pi, tau, numbers, + - * / %, brackets, and min, max, abs, sin, cos, floor, ceil, round, fract, sign, sqrt, exp, log, tan, atan, pow, step, clamp, mix, mod, smoothstep, random, noise
- value = 1 (-5 to 5): b, when nothing is wired into b

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in
- recipe "Dots that ripple from a click"
- recipe "Moves to the music"
- recipe "Recursive grid"
- recipe "Loops that turn, with light running through"
- recipe "Woven cloth"
- recipe "Worn edges"
- recipe "Stains and dust"
- recipe "Scratches"
- example "Water: waves that meet and run through each other"
- example "Smoke: light smoke that rises around two lime shapes, on deep green"
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Points with memory: a crowd that makes room"
