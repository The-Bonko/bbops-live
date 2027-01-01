# pointarrange: Point Arrange
Shelf: Points

Puts the points in another arrangement: in steps from the first to the last, scattered by chance, larger, turned or in a colour. With every slider at rest they stay where they are. Make a few arrangements and keep each with "+ State"; the slider "state" then glides from one to the other. With "stateby: name" every point reads its own place along them, such as the "t" of a Stagger with "then: go on", so the points leave one after another and one Stagger does all the moves.

## In
- points (points): the points to arrange: the letters of a Text, a Point Pattern
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- across = 0 (-4000 to 4000): steps from left to right: the last point moves this far to the right, the first as far to the left, the others in between
- down = 0 (-4000 to 4000): steps from top to bottom: the last point moves this far down, the first as far up, the others in between
- scatter = 0 (-4000 to 4000): how far every point moves by chance, at most
- unit = "own size" (one of own size | pixels): what "across", "down" and "scatter" count in: parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen, or pixels
- size = 1 (0 to 10): how many times as large (1 leaves the size)
- sizes = 0 (0 to 1): how much the size differs by chance: 1 is from nothing to twice as large
- turn = 0 (-360 to 360): degrees every point turns
- turns = 0 (-360 to 360): how many degrees it turns by chance, at most, to either side
- colour = [1,0.55,0.25] (a list of 3): the colour they go to
- tint = 0 (0 to 1): how much of that colour they take (0 leaves the colour)
- seed = 1 (0 to 99): another seed, other chances

## Used in (1, the recipes and the smallest first)
- example "Kinetic type: three arrangements of one word, without keys"
