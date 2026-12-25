# linechart: Line Chart
Shelf: Recipes

Numbers as a line, sharp at every size, with a dot, a name and its number at each. Type or paste the numbers in "rows". Inside are a Table, a Points to Curves and a Text: press I to see them, and "Make editable" to change more. "points" gives every number as a point, for smoke, sparks or labels of your own.

## In
- nothing
- every slider with a number, as "p:<name>", but letters

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- rows = "label, value\nMon, 12\nTue, 18\nWed, 9\nThu, 24\nFri, 30" (text): the numbers: one row a line, a name and a number. Paste them from a spreadsheet; the first line holds the names of the columns. While it runs other numbers glide to their place
- between = "smooth" (one of straight | smooth): the line from number to number
- line = 5 (0.5 to 60): how thick the line is, in pixels
- dots = 2 (0 to 20): how large the dots are, in % of the height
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
- Sparkline: {"line":3,"dots":0,"width":40,"height":14,"letters":2.5}
- Steps: {"between":"straight","line":3,"dots":2.5}
- Bold: {"line":14,"dots":0}
