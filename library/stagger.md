# stagger: Stagger
Shelf: Points

Gives every point its own moment: one after another they go from 0 to 1. It only writes that number, under a name ("t"); a Point Style behind it ("by: name") makes a size, a place, a turn or a colour of it. "length" is how long all of them take together, whatever their number, and "overlap" how much they run at the same time. It runs on the clock. Wire the "click" of a Pointer or a Button into "time" and it plays on every click; wire its "pressed at" into "place" as well, with "order: from a place", and every click sends a wave out from where you clicked. With "gives: seconds" it writes the seconds since the turn of each point: wire the points into the time of a Keys, an Oscillator or an Envelope and that one runs for every point in its own time. It takes the "cells" of a Tile Pattern, a Cellular Noise or a Cracks as well (Cell Stagger): then every cell goes in its turn and it gives a mono, for the "amount" of a Cell Transform; "gives: the picture" gives every cell the brightness of "picture" in its middle.

## In
- points (points): the points that take turns: the letters of a Text, a Point Pattern, the points of a block. Or the "cells" of a pattern: then every cell takes its turn
- time (value): the seconds it counts on: the clock when nothing is wired in, or the seconds since a click
- picture (mono): for "order: from a picture": where it is dark a point goes first, where it is 1 last
- place (vector): for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" or the "pressed at" of a Pointer gives it. It takes the place of px and py
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- order = "forward" (one of forward | backward | centre | edges | random | from a place | in a direction | from a picture): who goes first: the first point (a Point Sort in front of this node says which one that is), the last, the middle one, the two ends, by chance (everyone gets a turn of its own), the points near a place, the points on one side, or the points where a picture is dark
- together = "each point" (one of each point | word | line | name): which points take their turn together: none, the letters of a word or of a line of a Text, or the points with the same number under a name
- group = "id" (text): for "together: name": the name of the number, which counts 0, 1, 2 and so on (a Point Attribute or a Math can write it)
- groups = 8 (1 to 1000): for "together: name": how many groups there are. The words and lines of a Text are counted by themselves
- seed = 1 (0 to 99): another seed: another order for "random", another character for every point with "vary"
- px = 50 (0 to 100): for "from a place": the place, in % of the canvas width
- py = 50 (0 to 100): for "from a place": the place, in % of the canvas height
- reach = 80 (1 to 400): for "from a place": how far away the last ones are, in % of the canvas height
- direction = 0 (-180 to 180) [only when order is in a direction]: for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom
- length = 2 (0.01 to 600): how many seconds it takes until the last point is done
- overlap = 0.7 (0 to 1): 0: a point starts when the one before it is done. 1: all at the same time
- start = 0 (-600 to 600): how many seconds it waits before the first one starts
- then = "stay" (one of stay | back | again | back and again | go on): what happens at the end: they stay, go back the way they came, start again, go back and start again, or go on: they go again and the number counts on, from 1 to 2, from 2 to 3 (for a node with states and "stateby: name")
- rest = 1 (0 to 600): how many seconds it rests before it goes back, starts again or goes on
- ease = "smooth" (one of linear | smooth | ease out | overshoot | bounce): how a point goes from 0 to 1: at one speed, softly, fast at first, past 1 and back, or with a few bounces
- vary = 0 (0 to 1): how much every point has a character of its own: its own tempo, its own start (and its own spring), the same every time for the same "seed"
- gives = "0 to 1" (one of 0 to 1 | seconds | the picture): what it writes: how far the point is, or the seconds since its turn (0 until then), for a node with a time. "the picture" is for cells: every cell the brightness of "picture" in its middle
- mixed = 0.1 (0 to 1): cells: how much chance there is in the order: 0 goes exactly in turn, 1 is all by chance
- name = "t" (text): the name of the number; a, b, c or d writes that number itself

## Used in
- recipe "Letters one after another"
- recipe "Spin, then grow"
- recipe "Ripple from the click"
- recipe "Lines from behind their edge"
- recipe "Letters that melt together"
- recipe "Words that glitch apart"
- recipe "A splat capture that turns into another"
- recipe "Shapes that open one after another"
- example "Any screen: a title that fills every format"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
- example "Kinetic type: three arrangements of one word, without keys"
- example "Stretch and squeeze: a width for every letter"
