# keys: Keys
Shelf: Generate

A number that follows keys, as a node: one animation for as many sliders as you like. Put the keys on "value", in the timeline, or pull the keys of a slider off into this node with the arrow beside its name there. It runs on the clock. Wire the "click" of a Pointer or a Button (the seconds since) into "time" and the same animation plays from its start on every click; before the first click it waits at its first key. It takes Points as well: then it runs for every point in its own time ("on": the number with the seconds, as a Stagger with "gives: seconds" writes them), and "to" says where the answer goes.

## In
- time (any): what the keys count on, in seconds: 0 is the start of the timeline. The clock when nothing is wired in
- the sliders value, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- on = "name" (one of a | b | c | d | name | colour | opacity | size | x | y | height | speed | turn | age | row | random): Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". "turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point
- name = "t" (text): for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)
- unit = 100 (0.1 to 4000) [takes no wire] [only when on is size or x or y or height or speed]: how many pixels count as 1 for "on" (for "speed": pixels per second)
- to = "size" (one of same | a | b | c | d | name | colour | opacity | size | turn | push x | push y | push height | speed): Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), "push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point
- toname = "value" (text): for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name
- tounit = 100 (-4000 to 4000) [takes no wire] [only when to is push x or push y or push height or speed]: how many pixels 1 becomes for "to" (for "speed": pixels per second)
- value = 0 (-100000 to 100000): the number, and where its keys live
- min = -100000 (-100000 to 100000) [takes no wire]: a curve between two keys never goes below this
- max = 100000 (-100000 to 100000) [takes no wire]: a curve between two keys never goes above this

## Used in (1, the recipes and the smallest first)
- recipe "A number in a text"
