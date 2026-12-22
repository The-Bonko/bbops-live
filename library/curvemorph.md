# curvemorph: Curve Morph
Shelf: Curves

Turns the curves of a into those of b, with their colours and lines. Shapes are paired in their order; one without a partner grows out of its own middle.

## In
- a (curves): the curves at 0
- b (curves): the curves at 1
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- by = 0.5 (0 to 1): 0 is a, 1 is b
- points = 128 (8 to 1024): how many points each path is followed with in between: more keeps corners sharper and costs more
