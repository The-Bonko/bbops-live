# rendersheet: Render Sheet
Shelf: Points

Draws a grid of points as one closed surface with a picture on it. Wire its "surface" into a Shade for light, folds and shadow; "out" is the plain picture, without light. It is for points that lie in rows, such as a Point Pattern on "grid": whatever moves those points bends the sheet. A point of size 0 leaves a hole. Points carry their own colour, which is laid over the picture. With "point shadows" on the Shade it throws its shadow on itself and on what is behind it.

## In
- points (points): a grid of points, row by row: a Point Pattern on "grid", also after nodes that move it or a Points block. The strands of a Strands become one sheet, strand beside strand
- picture (color): what is on it: a Text, a film, any picture. Where that is clear there is a hole
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- every slider with a number, as "p:<name>"

## Out
- out (color)
- surface (surface)
- depth (mono) "depth"
- normal (color) "normal"

## Sliders (name = start value, range)
- sides = "one" (one of one | two): "two" is a closed skin, as a Shape to Sheet makes: a front and a back, each with the whole picture on it
- fit = "middle" (one of middle | whole canvas): which part of "picture" lies on the sheet: "middle" is the largest part of it with the shape of the grid, so squares stay squares; "whole canvas" pulls all of it over the sheet
- back = "the same" (one of the same | plain): what the back looks like: the picture showing through, or one colour as the paper of a poster
- backcolour = [0.85,0.85,0.82] (a list of 3) [only when back is plain]: for "plain": the colour of the back
- gain = 1 (0 to 10): brightness
- grid = "picture" (one of picture | fine | full | half): how fine it is drawn: "picture" goes with the pixels of the picture, two cells along each side of one; "fine" is twice as fine as the grid of the canvas
- columns = 0 (0 to 4096): how many points are beside each other in a row. 0 finds it by itself: the columns of a Point Pattern, or the points of a strand

## Used in
- recipe "A landscape of points"
