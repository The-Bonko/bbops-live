# shapesheet: Shape to Sheet
Shelf: Points

Makes a closed skin of points out of a flat shape: a front and a back that are sewn together along the edge. Wire a distance into it (a Mono to SDF behind a Text, or the "distance" of a Shape). Draw it with a Render Sheet with "sides" on "two". In a Points block, with a Hold Together on "sheet" and "sides" on "two", its "pressure" blows it up as a balloon. "round" gives it a thickness of its own: 0 is flat foil that wrinkles when it is blown up, 1 is a rounded body that does not.

## In
- distance (mono): the shape, as the distance to its edge in pixels, below 0 inside
- colour (color): a picture that gives every point its colour
- every slider with a number, as "p:<name>", but columns, rows

## Out
- out (points)

## Sliders (name = start value, range)
- columns = 160 (8 to 512) [takes no wire]: how many points are beside each other. More follows thin letters and small wrinkles better, and costs more
- rows = 90 (8 to 512) [takes no wire]: how many points are below each other, on each side
- width = 100 (1 to 400): the part of the canvas it looks at, in % of its width. A smaller part has finer points
- height = 100 (1 to 400): the part of the canvas it looks at, in % of its height
- x = 50 (-50 to 150): the middle of that part, in % of the canvas width
- y = 50 (-50 to 150): the middle of that part, in % of the canvas height
- round = 0 (0 to 1): how round it is by itself: 0 is two flat sheets, 1 is a body with a round edge
- thick = 6 (0.1 to 100): for "round": how far from the edge it goes on getting thicker, in % of the canvas height. For a circle with its own radius here it is a ball
