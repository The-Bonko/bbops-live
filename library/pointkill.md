# pointkill: Point Kill
Shelf: Points

Ends the life of points, between Points Begin and Points End. "on" says which: where a mask is bright, points that are too fast or too slow, points outside the canvas, a chance for every point, or points older than an age. "rate" is the share of them that dies per second (1 is at once) and "shrink" lets a point shrink away first. "after" says what comes then: "born again" at the source, or "gone" for good, so a picture is eaten away. On anything but "mask" the input says which points may die.

## In
- points (points): the points of which some die
- mask (mono): for "mask": where points die. For the others: which points may die (1 yes, 0 never)
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- on = "mask" (one of mask | speed | outside | chance | age): which points die: where the mask is bright, by their speed, outside the canvas, every point by chance, or by their age
- side = "too fast" (one of too fast | too slow): for "speed": which side of "pace" dies
- threshold = 0.5 (0 to 1): for "mask": points die where the mask is above this
- pace = 300 (0 to 8000): for "speed": the speed that counts, in pixels per second
- margin = 20 (-2000 to 2000): for "outside": how far outside the canvas, in pixels
- older = 2 (0 to 60): for "age": points older than this many seconds
- soft = 0 (0 to 1): how gradually it starts past the limit: 0 is a hard border, higher makes it rarer close to it
- rate = 0.9 (0 to 1): the share of those points that dies per second: 0.5 is half of them, 1 is all of them at once
- young = 0 (0 to 60): a point younger than this many seconds never dies here
- shrink = 0.3 (0 to 10): seconds in which a point shrinks away before it is dead
- after = "born again" (one of born again | gone): what happens then: the point is born again at the source, or it is gone for good
- seed = 1 (0 to 99): another seed, other chances
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it
