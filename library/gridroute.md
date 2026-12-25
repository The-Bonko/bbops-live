# gridroute: Grid Route
Shelf: Points

Finds a way over a grid for every point, from its start to its target, in straight lines and without ever touching: a cell belongs to one point at a time, so a point waits or goes around. It gives curves with their own times, one path for each point. Wire them into "curves" of a Follow Curve, with the same points as in "starts", and they go; or draw them with a Rasterize. Who is in the first row leaves first (a Point Sort changes that), and row 5 goes to the target in row 5 (a Point Match changes that). It works for points that are known before the picture is made: those of a Text, a Point Pattern or a Curves to Points, where they are set out. For a second walk after the first, wire the targets of the first into "starts".

## In
- starts (points): where they start: the points of a Text, a Point Pattern or a Curves to Points
- targets (points): where they go, row to row
- walls (curves): cells nobody may enter: the "curves" of a Shape, an SVG In. They count as they are at second 0
- every slider with a number, as "p:<name>", but seed

## Out
- out (curves)

## Sliders (name = start value, range)
- apart = 1 (0 to 20): how many steps there are between one point that leaves and the next (0: all at once, as far as there is room)
- patience = 0.5 (0 to 1): what a point does when another is in its way: 0 walks around, 1 waits
- first = "across" (one of across | down | by chance): which way a point goes first when both are as far
- cell = 100 (10 to 400): the size of a cell: 100 is as wide as the widest letter and as high as the font, or for other points as large as the space between them. Below that letters can touch
- shape = "letter" (one of letter | square): cells as wide as a letter, or as wide as they are high
- missing = "stay" (one of stay | come and go): for a point without a target or without a start: "stay" leaves it where it is. With "come and go" one without a target makes room when it is its turn, and one without a start begins in a free cell behind the last one
- snap = 2 (0 to 60): how many steps they take to line up on the grid before they go, and to close up at the end
- seed = 1 (0 to 99) [takes no wire]: for "by chance": another seed, other chances
