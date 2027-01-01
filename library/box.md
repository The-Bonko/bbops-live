# box: Box
Shelf: Generate
Write "version": 2 beside its "type"

A filled rectangle with a line around it and round corners: a panel, a card or a button behind a text. In a block of a Layout it fills that block. It can follow a box of the style of the project, so all your panels change together. "out" is the picture (blend it over what lies behind), "mask" is 1 inside and "distance" is how far every place is from its edge, in pixels, negative inside.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (color)
- mask (mono) "mask"
- distance (mono) "distance"

## Sliders (name = start value, range)
- fill = [0.098,0.11,0.129] (a list of 3): its colour
- solid = 1 (0 to 1): how much of that colour there is: 0 leaves only the line
- line = [0.169,0.184,0.216] (a list of 3): the colour of the line around it
- thick = 1 (0 to 100): how thick that line is, in pixels, inside the edge. 0 is no line
- corners = 12 (0 to 1000): how round the corners are, in pixels
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 60 (0 to 200): in % of the canvas height
- height = 40 (0 to 200): in % of the canvas height
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit
- fit = "fill" (one of fill | size): "fill" is as large as the block. "size" uses width and height, in % of the height of the block

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (2, the recipes and the smallest first)
- example "Style: a whole page goes from day to night"
- example "Menu: a bar that goes to three scenes"
