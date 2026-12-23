# pixelstretch: Pixel Stretch
Shelf: Filter

Pulls pixels out into stripes. "from bright parts" drags every bright pixel further in the direction of "angle", as wet paint runs. "from a line" repeats the line at "position" across everything beyond it, the look of a stretched print.

## In
- source (color): the picture to pull
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- mode = "from bright parts" (one of from bright parts | from a line): "from bright parts": every bright pixel is dragged on. "from a line": one line is repeated beyond it
- angle = 90 (-180 to 180): the direction the pixels are pulled in, in degrees: 0 is to the right, 90 down
- length = 200 (0 to 2000): how far a pixel is dragged, in pixels
- threshold = 0.6 (0 to 1): how bright a pixel must be to be dragged
- position = 50 (0 to 100): where the line is, in percent of the canvas along "angle"
- fade = 0.4 (0 to 1): how much a stripe gives way to the picture further out
- ragged = 0.3 (0 to 1): how much the length or the start differs from line to line

## Presets
- Drips: {}
- Wind: {"angle":0,"length":500,"ragged":0.6,"fade":0.6}
- Print: {"mode":"from a line","position":60,"fade":0,"ragged":0}
- Melting: {"mode":"from a line","position":55,"fade":0.2,"ragged":0.5}
