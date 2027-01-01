# stripes: Line Pattern
Shelf: Generate

Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a maze, where every tile lies one way or the other. "distance" is how far a place is from the edge of a line, "along" runs from 0 to 1 along it in every period, "height" is how high it lies, for a Shade, and "id" is a random number for every stripe, wave or strand, and for every tile of Truchet and the maze. "cells" is all of that on one wire: a Cell Transform turns stripes as the slats of a blind. With a "flow" wired in the stripes follow it: a fingerprint or zebra stripes along the lines of a photo, contour lines that flow around a logo.

## In
- picture (mono): makes the lines thinner where it is dark, and leaves them away at black: a picture engraved in lines
- flow (vector): for "stripes", "waves" and "weave": a direction at every place (an Edge Flow of a photo, the curl of a Slope around a logo) that the lines follow, a period apart, splitting and ending where it turns, as the lines of a finger. "turn" then turns them against it: 90 runs them across. Truchet and the maze are tiles that lie one way or the other on a square grid and ignore it
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- distance (mono)
- along (mono)
- height (mono)
- id (mono)
- centre (vector)
- size (vector)
- cells (cells)

## Sliders (name = start value, range)
- type = "stripes" (one of stripes | waves | weave | truchet | maze): which lines: "stripes" are straight, "waves" swing, "weave" is cloth, "truchet" is loops of quarter circles, "maze" is walls that go one way or the other
- period = 60 (4 to 800): from the start of one line to the start of the next, or how large a tile is, in pixels
- width = 0.5 (0 to 1): how much of the period is a line. A field wired into it is read at every pixel: a Falloff makes the lines thick near it and thin away from it
- turn = 0 (-180 to 180): turns the whole pattern around the middle of the canvas, in degrees
- edge = 1 (0 to 40): how soft the edges are
- bend = 0.8 (0 to 10) [only when type is waves]: for "waves": how far they swing, in periods
- length = 9 (0.5 to 100) [only when type is waves]: for "waves": how long a wave is, in periods
- seed = 0 (0 to 99): other numbers, and for "truchet" and "maze" another way through
- phase = 0 (-100 to 100): how far it has moved: periods for the stripes, the waves and the weave, quarter turns for the tiles of "truchet" and "maze". They lie still at every whole number. For keys
- tidy = 0.8 (0 to 1): with a "flow": 0 lets the pattern split and end often, as the lines of a finger or a zebra; 1 keeps it whole where the flow runs straight
- speed = 0 (-10 to 10): how fast it moves by itself, in periods or quarter turns per second

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (12, the recipes and the smallest first)
- recipe "Loops that turn, with light running through"
- recipe "Woven cloth"
- recipe "A picture engraved in lines"
- recipe "Scratches"
- recipe "A blind that turns to another picture"
- example "A photo engraved in lines"
- example "Fingerprint: stripes that flow around a word, a period apart, splitting where the flow turns"
- example "Cloth: a striped cloth that falls over a ball, on lilac"
- example "Music as the grooves of a record"
- example "Living space: planes that make room for each other and for the mouse"
- example "Poster wall: pull a poster off, and the next one hangs there"
- example "Tiles: a wall that turns over into another picture"
