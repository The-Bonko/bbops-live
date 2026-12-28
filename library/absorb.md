# absorb: Absorb
Shelf: Points

Lets every point take up what lies under it in a field, and empties the field there. "out" is the points with what they took, "field" the field with a hole under every point. On "size" the field is water (in pixels of height) and a point is a drop: what it takes makes it larger, as a volume, so a drop that runs through water grows and one that takes up a smaller drop grows a little. On "number" what it took is added to a number of its own. Between Points Begin and Points End it keeps taking, every step: rain on glass that runs into drops, a creature that grazes a field, a brush that soaks up paint. Put the field into a Block End through "field" so the field remembers what was taken.

## In
- points (points): the points that take up
- field (any): what they take from: its first channel is what a point takes; "field" comes out with all of its channels emptied under the points
- every slider with a number, as "p:<name>"

## Out
- out (points)
- field (as its input)

## Sliders (name = start value, range)
- into = "size" (one of size | number): "size": what a point takes makes it larger, as a drop that takes up water. "number": it is added to a number of the point ("name")
- reach = 1 (0 to 10): how far around a point it takes from, as so many times its size
- amount = 1 (0 to 1): the part of what lies under it that a point takes in a step: 1 takes it all, so the field is empty there
- ratio = 8 (0.5 to 200): for "size": how many times as wide as it is high a point is: 8 for a drop of water on glass. A higher number makes what it takes count for more
- start = "empty" (one of empty | its size): for "size": what a point that was just born holds. "empty": its size only says where it takes from, and it becomes as large as what it found there (a drop that a Peaks to Points found). "its size": it holds as much as its size says already
- name = "taken" (text): for "number": the name of the number that counts what the point took (a, b, c or d: that number itself)
- grid = "full" (one of fine | full | half): how fine the holes in the field are: "fine" is twice as fine as the grid of the canvas
