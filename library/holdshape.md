# holdshape: Hold Shape
Shelf: Points

Keeps the points of a piece in the shape they were born in, between Points Begin and Points End, so a box, a brick or a letter made of points falls, tumbles and lies on others as one thing. Put it last in the block, behind the Point Forces and the Point Relax that keeps the pieces apart. The points of one piece follow each other and carry the same number "piece" (or "id"), counted up: the recipe Falling Boxes makes such points with a Point Code. "stiff" at 1 is a rigid body, lower is jelly. Every point gets the turn of its piece, so a Render Points with "shape" on "square" draws it as one block.

## In
- points (points): the points of the pieces, after everything that pulls at them and keeps them apart
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- stiff = 1 (0 to 1): how fully a piece goes back to its shape in a step: 1 is a rigid body, 0.2 a jelly
- most = "64" (one of 16 | 64 | 256 | 1024): how many points the largest piece has; more costs more. Behind that many a piece is cut off

## Used in
- example "A word that falls apart into letters"
