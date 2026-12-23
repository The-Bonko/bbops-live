# cellstagger: Cell Stagger
Shelf: Generate

Gives every cell of a pattern its own moment: one after another they go from 0 to 1. Wire it into the "amount" of a Cell Transform, and every tile moves in its turn; or use it as any mask. It is what a Stagger is for points, with the same words. "length" is how long all of them take together and "overlap" how much they run at the same time. It runs on the clock. Wire the "click" of a Pointer into "time" and its "pos" into "place", and the tiles go from where you click. With "gives: the picture" there is no time in it: every cell takes the brightness the picture has in its middle.

## In
- cells (cells): the "cells" of a Tile Pattern, a Cellular Noise, a Cracks or a Line Pattern. Nothing wired: the whole canvas is one cell
- time (value): the seconds it counts on: the clock when nothing is wired in, or the seconds since a click
- place (vector): for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" of a Pointer gives it. It takes the place of px and py
- picture (mono): for "order: from a picture" and "gives: the picture": it is read in the middle of a cell. Where it is dark a cell goes first
- every slider with a number, as "p:<name>"

## Out
- out (mono)

## Sliders (name = start value, range)
- order = "from a place" (one of random | from a place | in a direction | from a picture): who goes first: by chance, the cells near a place, the cells on one side, or the cells where a picture is dark
- px = 50 (0 to 100): for "from a place": the place, in % of the canvas width
- py = 50 (0 to 100): for "from a place": the place, in % of the canvas height
- reach = 100 (1 to 400): for "from a place": how far away the last ones are, in % of the canvas height
- direction = 0 (-180 to 180): for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom
- mixed = 0.1 (0 to 1): how much chance there is in the order: 0 goes exactly in turn, 1 is all by chance
- length = 2 (0.01 to 600): how many seconds it takes until the last cell is done
- overlap = 0.4 (0 to 1): 0: a cell is done almost at once, so they go one after another. 1: all at the same time
- start = 0 (-600 to 600): how many seconds it waits before the first one starts
- then = "stay" (one of stay | back | again | back and again): what happens at the end: they stay, go back the way they came, start again, or go back and start again
- rest = 1 (0 to 600): how many seconds it rests before it goes back or starts again
- ease = "smooth" (one of linear | smooth | ease out | overshoot | bounce): how a cell goes from 0 to 1: at one speed, softly, fast at first, past 1 and back, or with a few bounces
- gives = "0 to 1" (one of 0 to 1 | seconds | the picture): what comes out: how far the cell is, the seconds since its turn (0 until then) for the "time" of another node, or the brightness of the picture in the middle of the cell

## Presets
- There and back: {"then":"back and again","length":2.5,"rest":0.5}
- Left to right: {"order":"in a direction","mixed":0.15}
- One by one: {"order":"random","overlap":0.05,"length":4,"ease":"ease out"}
- Mosaic: {"gives":"the picture"}

## Used in
- recipe "Rings of tiles"
- recipe "Tiles that turn over"
- recipe "Blocks in the light"
- recipe "A floor that falls where you click"
- recipe "Letters that break where you click"
- recipe "A picture that breaks into pieces"
- recipe "Glass that breaks and falls"
- recipe "A blind that turns to another picture"
- example "Tiles: a wall that turns over into another picture"
- example "Cracks: break through a palette of glass"
