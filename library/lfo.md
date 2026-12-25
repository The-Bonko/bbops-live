# lfo: Oscillator
Shelf: Generate

A number that goes up and down between "min" and "max", again and again. Wire it into a parameter (the dot beside a slider). With "shape" on "wander" it wanders between them without ever repeating (Wander): noise over time, another "seed" another way. It takes Points as well: then it runs for every point in its own time ("on": the number with the seconds, as a Stagger with "gives: seconds" writes them), and "to" says where the answer goes.

## In
- time (any): what it counts on, in seconds; the clock when nothing is wired in
- every slider with a number, as "p:<name>", but unit, tounit, detail, seed

## Out
- out (value)

## Sliders (name = start value, range)
- on = "name" (one of a | b | c | d | name | colour | opacity | size | x | y | height | speed | turn | age | row | random): Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". "turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point
- name = "t" (text): for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)
- unit = 100 (0.1 to 4000) [takes no wire] [only when on is size or x or y or height or speed]: how many pixels count as 1 for "on" (for "speed": pixels per second)
- to = "size" (one of same | a | b | c | d | name | colour | opacity | size | turn | push x | push y | push height | speed): Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), "push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point
- toname = "value" (text): for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name
- tounit = 100 (-4000 to 4000) [takes no wire] [only when to is push x or push y or push height or speed]: how many pixels 1 becomes for "to" (for "speed": pixels per second)
- shape = "sine" (one of sine | triangle | square | saw | ramp | bounce | ease | wander): the way up and down: a smooth sine, straight lines, a jump, a slow rise and a fall at once (or the other way round), a bouncing ball, a triangle with soft ends, or "wander": a smooth random drift that never repeats (the Wander of before)
- speed = 0.5 (0 to 10): rounds per second
- min = 0 (-100 to 100): the lowest number it gives
- max = 1 (-100 to 100): the highest number it gives
- phase = 0 (0 to 1): where in its round it starts
- width = 0.5 (0 to 1): for "square": the part of a round it is high
- detail = 0.3 (0 to 1) [takes no wire] [only when shape is wander]: for "wander": how much small, faster movement lies on top
- seed = 1 (0 to 99) [takes no wire] [only when shape is wander]: for "wander": another seed, another way
- loop = "off" (one of off | on): for "wander": on, after a number of turns it comes back to where it began, without a seam
- rounds = 6 (1 to 600) [only when shape is wander, loop is on]: for "wander": the turns after which it begins again
- rest = "off" (one of off | on): for "wander": on, it stands still at every new number before it goes to the next: random numbers, one per turn
- hold = 0.5 (0 to 1) [only when shape is wander, rest is on]: for "wander": the part of a turn that it stands still: 1 jumps from number to number

## Used in
- recipe "Type around a cylinder"
- recipe "Type on a ribbon in space"
- recipe "Letters on a helix in space"
- recipe "Real letters round a drum"
- recipe "A morph that wipes through"
- recipe "One solid, two letters"
- recipe "Something that breathes"
- recipe "Hair that swings"
- recipe "A wall of words that sways"
- example "Points with memory: a crowd that makes room"
- example "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece"
- example "Kinetic type: letters that let go and come back"
