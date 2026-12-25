# pointsort: Point Sort
Shelf: Points

Puts the points in another order. They stay where they are: only their row changes, and with that who goes first in a Stagger, who goes where in a Point Blend, and who lies on top in a Render Points ("over"). The letters of a Text keep their shape, word and line. "left to right", "top to bottom", "from a place" and "by name" look at where the points are set out, so they need the points of a Text, a Point Pattern or a Curves to Points; nodes in between that move them change nothing about the order. The other orders work on all points.

## In
- points (points): the points to put in another order
- no slider takes a wire

## Out
- out (points)

## Sliders (name = start value, range)
- order = "centre" (one of forward | backward | centre | edges | random | left to right | top to bottom | from a place | by name): who comes first: as they came, the last, the middle one, the two ends, by chance, the point most to the left, the highest, the one nearest to a place, or the one with the lowest number under a name
- name = "word" (text): for "by name": the name of that number. A Text gives "word", "line", "place" and "advance" (how wide the letter is), a Curves to Points "along" and "path"
- px = 50 (0 to 100) [takes no wire]: for "from a place": the place, in % of the canvas width
- py = 50 (0 to 100) [takes no wire]: for "from a place": the place, in % of the canvas height
- seed = 1 (0 to 99) [takes no wire]: for "random": another seed, another order (the same as in a Stagger with that seed)
- flip = "off" (one of off | on): the other way around: right to left, the furthest first, the highest number first
