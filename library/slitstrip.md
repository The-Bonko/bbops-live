# slitstrip: Slit Strip
Shelf: Filter

Keeps one line of the picture every step and lays the lines side by side: along one way the picture is time, along the other the line. What stands still becomes stripes, and what passes the line is drawn as it passes, stretched or squeezed by its speed: a dancer, a face that turns, a train. It reaches back many seconds at the full sharpness of the line, for little memory. "scroll" moves the picture on, the newest line at one side; "wipe" writes the lines in place, like a scanner.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): the picture whose line is kept: a camera, a film, a moving Text
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- slit = "vertical" (one of vertical | horizontal): the way the line runs through the picture: vertical gives time from left to right, horizontal from top to bottom
- at = 0.5 (0 to 1): where the line lies, from the left (or top) edge, 0, to the right (or bottom) edge, 1. Wire a Pointer or an LFO in to let it walk
- show = "scroll" (one of scroll | wipe): scroll: the picture moves on and the newest line is always at one side. wipe: every line stays where it was written, and the writing runs across and starts again
- newest = "end" (one of end | start): end: the newest line at the right (or the bottom), start: at the left (or the top)
- length = "480" (one of 120 | 240 | 480 | 960): how many lines it keeps: they fill the picture from one side to the other
- every = "1" (one of 1 | 2 | 3 | 4): a line is kept every so many steps of 1/60 s: higher reaches further back, slower
- detail = "medium" (one of low | medium | high): how many pixels a line keeps: low 512, medium 1024, high 2048

## Used in (1, the recipes and the smallest first)
- example "Slit Strip: one line of a picture, kept every step, as a picture of time"
