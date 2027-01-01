# fieldmeasure: Measure
Shelf: Utility

How much of a field there is inside a box: "covered" is the part of it above "above" (0 to 1, 0.8 is 80%), "mean" the average value and "highest" the brightest place. Wire them into a Text ({a:0}% with a range of 0 to 100), the input of a Director ("play > won when a > 0.8"), or any slider. Of a colour it measures the brightness, or with "of: coverage" how much is covered at all (paint on an empty canvas). A mask in "mask" says which places count and how much, so the box can be the letters of a Text or any shape. It looks at the same 64 by 64 places every step, one step late, so it is the same at every run.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any): the field to measure: a painting, smoke, a mask, a picture
- mask (mono): which places count, and how much (0 leaves a place out); every place in the box when nothing is wired
- every slider with a number, as "p:<name>"

## Out
- covered (value)
- mean (value)
- highest (value)

## Sliders (name = start value, range)
- of = "brightness" (one of brightness | coverage): a colour: measure its brightness, or how much it covers (its alpha). A mono field is measured as it is
- above = 0.5 (0 to 1): a place counts as covered when its value is above this
- left = 0 (0 to 100): the left of the box, in % of the canvas width
- top = 0 (0 to 100): the top of the box, in % of the canvas height
- right = 100 (0 to 100): the right of the box, in % of the canvas width
- bottom = 100 (0 to 100): the bottom of the box, in % of the canvas height

## Used in (2, the recipes and the smallest first)
- recipe "How much is painted"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
