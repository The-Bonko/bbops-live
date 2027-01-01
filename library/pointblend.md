# pointblend: Point Blend
Shelf: Points

Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn. "amount" says how far: 0 is "points", 1 is "target". With "by: name" every point reads a number of its own for that, such as the "t" of a Stagger, so they leave one after another. "arc" lets them go there in a bend. There are as many points as in "points", and they keep their own numbers. With "letters" the letters of one Text also turn into those of another. For points that fly there by themselves, use a Point Target in a block.

## In
- points (points): the points at 0
- target (points): the points at 1, point 1 to point 1; with fewer of them they are shared. A point without a target stays
- mask (mono): how much it counts, read where the point stands in "points": 1 is fully, 0 leaves it there
- every slider with a number, as "p:<name>", but seed

## Out
- out (points)

## Sliders (name = start value, range)
- by = "amount" (one of amount | name): what says how far a point is: the slider "amount" for all of them, or a number of the point itself
- amount = 0.5 (-1 to 2): 0 is "points", 1 is "target"; below 0 and above 1 it goes on past them
- name = "t" (text): for "by: name": the name of the number on "points", as a Stagger writes it
- path = "straight" (one of straight | arc): the way from one to the other: a straight line, or a bend
- bend = 0.25 (-2 to 2): for "arc": how far the bend goes out, in parts of the distance. Positive is to the left of where the point goes, negative to the right
- mix = "everything" (one of everything | place | place and turn | all but place): "everything" mixes the size, the colour and the turn as well, "place" only moves the point, "place and turn" also turns it, and "all but place" leaves it where it is (behind a Follow Curve, which has put it there)
- letters = "keep" (one of keep | become the target): for the letters of a Text with those of another Text in "target": "keep" shows the first text, "become the target" turns every letter into the other one somewhere on its way. A longer text gets letters, a shorter one loses some. They are drawn in the font of the first Text
- seed = 1 (0 to 99) [takes no wire] [only when letters is become the target]: for "become the target": another seed, and the letters turn at other moments

## Used in (2, the recipes and the smallest first)
- recipe "A splat capture that turns into another"
- example "Splats: a capture that becomes a word"
