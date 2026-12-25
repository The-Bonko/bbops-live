# ringchart: Ring Chart
Shelf: Recipes

Numbers as parts of a ring, sharp at every size, each with its name beside it. Type or paste the numbers in "rows". Inside are a Table that lays the rows around, a circle that a Curve Trim cuts in pieces, and a Text: press I to see them, and "Make editable" to use another line than a circle. "points" gives the middle of every part.

## In
- nothing
- every slider with a number, as "p:<name>", but letters

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- rows = "label, value\nMon, 12\nTue, 18\nWed, 9\nThu, 24\nFri, 30" (text): the numbers: one row a line, a name and a number. Paste them from a spreadsheet; the first line holds the names of the columns. While it runs other numbers glide to their place
- line = 40 (0.5 to 300): how thick the ring is, in pixels
- gap = 6 (0 to 100): the space between two parts, in pixels
- beside = 26 (-200 to 200): how far the letters stand from the ring, in % of the height. 0 is on the line, below 0 inside
- grow = 1 (0 to 1): how far the numbers have come: 0 is nothing, 1 is all there. Keys on it build the chart up
- paint = "a colour each" (one of one colour | a colour each): one colour for all rows, or one for each that is easy to tell apart. A column of colours in the rows, such as #ff8800, goes first
- colour = [0.87,1,0.46] (a list of 3): the colour of the chart
- say = "{label}\n{share:0}%" (text): what stands at every number: {value}, {value:1} with one digit, {share:0}%, or any column by its name. Empty: nothing
- letters = 4.5 (1 to 30) [takes no wire]: the size of the letters, in % of the height
- ink = [1,1,1] (a list of 3): the colour of the letters
- x = 50 (0 to 100): centre, in % of the width
- y = 50 (0 to 100): centre, in % of the height
- width = 50 (1 to 300): in % of the canvas height, or of the width of its mask
- in = "" (text): the mask of a Layout node it stands in. Every place and size is then a part of that mask. "canvas" is no mask

## Presets
- Thin: {"line":8,"gap":4}
- Pie: {"line":120,"gap":3,"width":35,"beside":0}
- Names inside: {"line":24,"width":70,"beside":-24}
