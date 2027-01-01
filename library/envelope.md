# envelope: Envelope
Shelf: Generate

Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release". Wire the "age" of a Key, the "click" of a Pointer or a Button into "age", and the output into a slider: a flash, a kick or a ripple on every click. It takes Points as well: then it runs for every point in its own time ("on": the number with the seconds, as a Stagger with "gives: seconds" writes them), and "to" says where the answer goes.

## In
- age (any): the seconds since the event (it falls back to 0 on a new one)
- every slider with a number, as "p:<name>", but unit, tounit

## Out
- out (value)

## Sliders (name = start value, range)
- on = "name" (one of a | b | c | d | name | colour | opacity | size | x | y | height | speed | turn | age | row | random): Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". "turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point
- name = "t" (text): for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)
- unit = 100 (0.1 to 4000) [takes no wire] [only when on is size or x or y or height or speed]: how many pixels count as 1 for "on" (for "speed": pixels per second)
- to = "size" (one of same | a | b | c | d | name | colour | opacity | size | turn | push x | push y | push height | speed): Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), "push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point
- toname = "value" (text): for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name
- tounit = 100 (-4000 to 4000) [takes no wire] [only when to is push x or push y or push height or speed]: how many pixels 1 becomes for "to" (for "speed": pixels per second)
- attack = 0.05 (0 to 5): seconds to rise
- hold = 0 (0 to 5): seconds it stays at the top
- release = 0.8 (0 to 10): seconds to die away
- curve = "smooth" (one of linear | smooth | exp): the shape of the rise and the fall; "exp" starts fast and ends slowly
- base = 0 (-100 to 100): the number before and after
- peak = 1 (-100 to 100): the number at the top

## Used in (11, the recipes and the smallest first)
- recipe "A sound on a click"
- recipe "It rests, and wakes when touched"
- recipe "Cracks that grow where you click"
- recipe "Burst from the click"
- recipe "The camera follows and shakes"
- recipe "Glass that breaks and falls"
- example "Loose words: they rest, wake when touched, can be thrown and fall into order"
- example "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
- example "Cracks: break through a palette of glass"
