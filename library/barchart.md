# barchart: Bar Chart
Shelf: Recipes

Numbers as bars, sharp at every size, with a name under each and its number on top. Type or paste the numbers in "rows". Inside are a Table, a Shape copied on its points by a Curve Duplicate, and a Text for the letters: press I to see them, and "Make editable" to use another shape or to put an effect on the bars. "points" gives the top of every bar, for smoke, sparks or dots.

## In
- nothing
- every slider with a number, as "p:<name>", but letters

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- rows = "label, value\nMon, 12\nTue, 18\nWed, 9\nThu, 24\nFri, 30" (text): the numbers: one row a line, a name and a number. Paste them from a spreadsheet; the first line holds the names of the columns. While it runs other numbers glide to their place
- way = "up" (one of up | sideways): which way the bars grow. Sideways gives long names more room
- thick = 0.65 (0.02 to 1): how much of the space for each bar it takes
- round = 0.25 (0 to 1): how round the ends are
- grow = 1 (0 to 1): how far the numbers have come: 0 is nothing, 1 is all there. Keys on it build the chart up
- paint = "one colour" (one of one colour | a colour each): one colour for all rows, or one for each that is easy to tell apart. A column of colours in the rows, such as #ff8800, goes first
- colour = [0.87,1,0.46] (a list of 3): the colour of the chart
- say = "{value}" (text): what stands at every number: {value}, {value:1} with one digit, {share:0}%, or any column by its name. Empty: nothing
- names = "{label}" (text): what stands on the axis under every row. Empty: nothing
- letters = 4.5 (1 to 30) [takes no wire]: the size of the letters, in % of the height
- ink = [1,1,1] (a list of 3): the colour of the letters
- x = 50 (0 to 100): centre, in % of the width
- y = 50 (0 to 100): centre, in % of the height
- width = 100 (1 to 300): in % of the canvas height, or of the width of its mask
- height = 60 (1 to 300): in % of the height
- in = "" (text): the mask of a Layout node it stands in. Every place and size is then a part of that mask. "canvas" is no mask

## Presets
- Report: {"thick":0.8,"round":0}
- Pills: {"thick":0.5,"round":1,"paint":"a colour each"}
- Long names: {"way":"sideways","thick":0.6,"width":80,"height":50}

## Used in (1, the recipes and the smallest first)
- example "Charts: a poster with one big number, and the week in bars beside it"
