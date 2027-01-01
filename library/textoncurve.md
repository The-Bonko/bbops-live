# textoncurve: Text on Curve
Shelf: Points

Sets the lines of a Text along curves: the first line along the first path, the second along the second, turned with the curve. Wire "points" of a Text into "points", a Shape, an SVG In or any other curves into "curves", and a Render Type behind it. With "fit: grow" the letters become as large as it takes for the line to go round once, whatever the size of the Text. For rings around each other: a Shape (circle) through a Curve Duplicate (pattern line, gaps 0, and a "size" above 1 under Copies), and "fit: rings": the letters are then as tall as the room between two rings and every line goes round its ring as often as fits, so more rings give smaller letters and fewer rings larger ones, and they never lie on each other. Any shape will do; at a corner that points inwards (a star) the letters meet, so give the Shape some "round". With "bend" the letters themselves go round with the curve. Give the Text enough "width", or the browser breaks a long line in two.

## In
- points (points): the letters of a Text
- curves (curves): where they stand: every path takes one line. A line that has no path of its own is left out; with "repeat: again" a path that has no line of its own takes the first one again
- every slider with a number, as "p:<name>", but gap, fill

## Out
- out (points)

## Sliders (name = start value, range)
- repeat = "once" (one of again | once): when there are more curves than lines: "again" starts at the first line once more, so no curve stays empty, and on a longer curve a line stands there a few times in a row so its letters keep about their size; "once" leaves those empty
- fit = "as it is" (one of as it is | spread | grow | rings): "as it is" keeps the letters as the Text has them; "spread" opens the line until it fills the curve; "grow" makes the letters so large that the line fills it; "rings" is for curves around each other (a Curve Duplicate): the letters are as tall as the room to the next curve, and the line goes round as many times as fits, so every ring is full and none touch, however many rings there are
- gap = 0.6 (0 to 20) [takes no wire] [only when fit is spread or grow or rings]: the room left between the end of the line and its start, in times the height of the letters
- fill = 0.8 (0.05 to 3) [takes no wire] [only when fit is rings]: for "rings": how much of the room between two rings the letters take: 1 is all of it, so they touch the next ring
- start = 0 (-1000 to 1000): where on the curve the line begins, in % of its length
- speed = 0 (-600 to 600): how fast the lines go along, in times round per minute
- turns = "one way" (one of one way | in turn): "in turn" lets every other line go the other way
- side = "outside" (one of outside | inside): which side the feet of the letters stand on: "inside" reads the other way along the curve, for text along the bottom of a circle
- lift = 0.4 (-20 to 20): off the curve, in times the height of the letters: at 0 the curve runs through their middle, at 0.4 the letters stand on it
- bend = 0 (0 to 1): how much the letters themselves bend with the curve: at 0 every letter is straight and turns as a whole, at 1 its foot follows the curve. The Render Type behind it draws them so

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"repeat":"again"}

## Used in (5, the recipes and the smallest first)
- recipe "Words along a shape that you pull"
- recipe "Words around a blob"
- example "Drawn line: words that run along a line drawn with the pen"
- example "Type rays: words that stream out from the middle"
- example "Rubber: rings of words that you pull open"
