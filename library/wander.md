# wander: Wander
Shelf: Generate

A number that wanders between "min" and "max" without ever repeating: noise over time. Another "seed" wanders another way.

## In
- time (any): what it counts on, in seconds; the clock when nothing is wired in
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- speed = 0.5 (0 to 10): how fast it wanders: turns per second, roughly
- min = 0 (-100 to 100): the lowest number it gives
- max = 1 (-100 to 100): the highest number it gives
- detail = 0.3 (0 to 1): how much small, faster movement lies on top
- seed = 1 (0 to 99): another seed, another way
- loop = "off" (one of off | on): on: after a number of turns it comes back to where it began, without a seam
- rounds = 6 (1 to 600) [only when loop is on]: the turns after which it begins again
- rest = "off" (one of off | on): on: it stands still at every new number before it goes to the next: random numbers, one per turn
- hold = 0.5 (0 to 1) [only when rest is on]: the part of a turn that it stands still: 1 jumps from number to number

## Used in
- recipe "An ink trail"
