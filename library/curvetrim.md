# curvetrim: Curve Trim
Shelf: Curves

Keeps a part of every path, measured along its length: wire an Oscillator into "end" and a line draws itself. "shift" moves that part along; on a closed path it goes round and round. Trim works on lines: give the curves a line with Curve Style (a fill closes the part straight across). With points in "points" that part is divided: every point gets a piece of it, as long as its number says and in its colour. A circle becomes a ring chart, a road on a map its stages.

## In
- curves (curves): the curves to work on
- points (points): divides every path in pieces, one for each point: those of a Table, or others that are known before the picture is made
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- start = 0 (0 to 1): where the part begins: 0 is the start of the path
- end = 0.5 (0 to 1): where it ends: 1 is the end of the path
- shift = 0 (-100 to 100): moves the part along the path; 1 is once around
- measure = "each path" (one of each path | all together): "all together" takes the paths one after the other, as if they were one long line
- by = "value" (text): the number of a point that says how long its piece is, as a part of all of them together. A name they do not have: all as long
- gap = 0 (0 to 200): the space between two pieces, in pixels
- ink = "of the points" (one of of the points | their own): the colour of the pieces: that of their point, or that of the curve
