# table: Table
Shelf: Points

Rows of numbers as points: one row is one point, and its columns are numbers with a name. Type them, or paste them from a spreadsheet; the first line holds the names. Without more the points stand next to each other; "across" and "up" name the columns that say where a point stands. "points" is where each number is, "axis" the same points on the line they start from. A Curve Duplicate makes bars of them, a Points to Curves a line, a Render Points dots, and a Text with these points in "points" writes a label at each: {label} and {value} are filled in. Other numbers glide to their place. A column of colours such as #ff8800 paints the points. The first four columns of numbers also go along to every node for points.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- points (points)
- axis (points)

## Sliders (name = start value, range)
- rows = "label, value\nRed, 12\nGreen, 30\nBlue, 21\nWhite, 8" (text): one row a line, with commas, semicolons or tabs between the cells. The first line holds the names of the columns. The lines of a song with their times (LRC) or the captions of a film (SRT, WebVTT) can be pasted as they are: they become rows with "time" in seconds and "label", for a Cues
- address = "" (text): an address the rows come from, instead of the ones above: a CSV file, or JSON such as a weather or stock service gives. The rows above stand there until it answers, and stay when it does not. The other site has to let pages read it. Never put a secret key in it: everybody who opens the page can see it
- part = "" (text): which part of the JSON holds the rows, such as hourly or data.stations. Empty: the only list there is, or the whole as one row
- every = 0 (0 to 86400): the seconds after which it asks again. 0 is once. A render asks once, before it starts
- lay = "across" (one of across | down | around): how the rows follow each other when no column says so: next to each other, below each other, or around a ring in which every row has a part as large as its number
- up = "" (text): the column that says how far a point is from the axis, "value" for the first one with numbers (for "around": how large its part is). Empty: they all stand on the middle
- across = "" (text): the column that says where a point stands along the axis, such as a year. Empty: at equal distances, in the order of the rows
- low = 0 (-1000000 to 1000000): the number of "up" at the axis
- high = 0 (-1000000 to 1000000): the number of "up" at the other side. The same as "low": the largest number there is
- from = 0 (-1000000 to 1000000): the number of "across" at the start
- till = 0 (-1000000 to 1000000): the number of "across" at the end. The same as "from": the numbers there are, from the smallest to the largest
- grow = 1 (0 to 1): how far the numbers have come: 0 is all on the axis, 1 is there. Keys on it build a chart up
- apart = 0.5 (0 to 1): for "grow": 0 lets all rows come at once, 1 one after the other
- glide = 0.8 (0 to 20): the seconds in which other numbers go to their place
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 100 (0 to 300): in % of the canvas height, or of the width of its mask (for "around": of its height)
- height = 60 (0 to 300): in % of the canvas height, or of the height of its mask
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- size = 6 (0 to 200): radius of a point, in pixels
- paint = "one colour" (one of one colour | first to last | a colour each): the colour of the points: one for all, from the first colour to the last, or eight colours that are easy to tell apart. A column of colours goes first
- colour = [1,1,1] (a list of 3): the colour of every point, or of the first
- last = [0.3,0.6,1] (a list of 3): the colour of the last point
- find = "" (text): words to look for. Every row then gets the number "match" (the first of its four): 1 where all of these words stand in its text, 0 elsewhere. {name} takes what people type in a Text with "field" on that name, while they type. A Point Style that reads "match" makes the rows that fit larger, or the others pale

## Used in (8, the recipes and the smallest first)
- recipe "Lines on their time"
- recipe "The next text at every click"
- recipe "Cards you can grab and throw"
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
