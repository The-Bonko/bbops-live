# pointattribute: Point Attribute
Shelf: Points

Writes a number of its own on every point, under a name you choose. A point carries four such numbers; a Point Style behind this node reads one by its name ("by: name") and makes a size, a colour, a turn or a depth of it. "picture" reads the input "value" at the place of the point, "number" is one number for all (wire a Value or a Time into it), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point. "points" takes the number "take" of other points, row for row: the "match" of a Table that looks for words, onto the points of a block. "every" gives 1 to every n-th point, word or line and 0 to the others: with low -1 a Point Style behind it turns every third row the other way. A fifth name on the same points is an error on the node.

## In
- points (points): the points that get the number
- value (mono): for "picture": read at the place of each point
- other (points) "from": for "points": the points whose number it takes, row for row
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- name = "value" (text): the name of the number; a, b, c or d writes that number itself
- from = "picture" (one of picture | number | row | random | every | points): where the number comes from
- take = "value" (text): for "points": the name of the number on the points in "from" (a, b, c or d: that number itself). Rows they do not have give 0
- every = 2 (1 to 100): for "every": 1 for every this many, 0 for the ones between
- offset = 0 (0 to 100): for "every": which one of them gets the 1 first: 0 the first, 1 the second
- per = "point" (one of point | word | line | name): for "every": what it counts: the points one by one, the words or the lines of a Text (all letters of a word get the same), or the number under a name
- group = "id" (text): for "per: name": the name of the number that counts 0, 1, 2 (a Point Attribute, a Math or a Stagger can write it)
- number = 1 (-10 to 10): for "number": the number every point gets
- low = 0 (-10 to 10): what 0 becomes
- high = 1 (-10 to 10): what 1 becomes
- seed = 1 (0 to 99): for "random": another seed, other chances

## Used in
- recipe "Every third line the other way"
- recipe "It spreads from point to point"
- recipe "Particle life"
- example "Stretch and squeeze: a width for every letter"
- example "LOUDER: rows of type that swell with the music"
- example "Half and half: matte orange paint and lime pearl that pour into one glass and mix, on lavender"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
