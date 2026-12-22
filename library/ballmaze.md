# ballmaze: Ball Maze
Shelf: Recipes

Balls in a round maze that turns: they roll along its walls, fall through its gaps and hang on each other on thin wires. In Play take one with the mouse and throw it. The rows of the table are the balls, as in a Swatch Graph: "colour" paints them, "label" is written on them, "to" hangs a ball on another one. Inside are an SVG In with the maze, a Curve Transform that turns it, a Rasterize whose "distance" the balls roll along, and the blocks of a Swatch Graph.

## In
- pos (vector): where the hand is that takes hold, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse
- press (mono): above 0.5 the hand holds on. Without it that is the button of the mouse
- every slider with a number, as "p:<name>"

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- rows = "label, colour, to\n+, #1428C8, 0\n+, #1428C8, 1\n+, #F2A33A, 0\n+, #5B6CFF, 3\n+, #E8582B, 0\n+, #DFE6FF, 0\n+, #0A1A9E, 6\n+, #E8582B, 0" (text): one ball a line: "label" is written on it, "colour" paints it, "to" is the row it hangs on (from 1; 0 is none)
- small = 12 (2 to 200): the radius of the smallest ball, in pixels
- large = 20 (2 to 200): the radius of the largest ball, in pixels
- weight = 1 (-4 to 6): how hard they fall
- spin = 12 (-360 to 360): how fast the maze turns, in degrees a second
- stretch = 0 (0 to 1): how far the wires give: 0 is rods, more is springs
- bounce = 0.2 (0 to 1): how much they bounce off each other
- grab = 40 (0 to 1000): how large the hand is that takes hold, in pixels: 0 is none
- rings = 5 (2 to 12): how many rings the maze has
- seed = 3 (0 to 999): another maze
- exits = "closed" (one of closed | open): "open" leaves gaps in the outer ring too, so balls fall out
- ties = "rods" (one of rods | ropes): "rods" keep their length both ways, "ropes" only keep the balls from going further apart
- calm = 0.3 (0 to 20): how soon they come to rest
- wire = "straight" (one of straight | sag | wire): the shape of the wires between balls
- bend = 0.4 (0 to 2): how far a wire bends or hangs
- width = 1 (0 to 40): how wide the wires are, in pixels
- walls = [0.94,0.94,0.96] (a list of 3): the colour of the walls
- labels = "on" (one of on | off): the label of every row, written on its ball
- letters = 2.2 (0.3 to 20): the size of the labels, in % of the canvas height
- ink = [0.07,0.07,0.09] (a list of 3): the colour of the labels on light balls; on dark balls they are white
- font = "system-ui, sans-serif" (text): a font family as in CSS

## Used in
- example "Balls in a round maze that turns"
