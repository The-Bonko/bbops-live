# checkerboard: Checkerboard
Shelf: Generate

A checkerboard of 0 and 1, turned around the middle of the canvas. "edge" softens the squares.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (mono)

## Sliders (name = start value, range)
- size = 80 (4 to 800): the width of a square
- turn = 0 (-180 to 180): degrees
- edge = 1 (0 to 40): how soft the edges are

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in
- example "Shuffle: three masks packed in one picture, the channels swapped round"
