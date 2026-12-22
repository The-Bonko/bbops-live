# timefilter: Time Filter
Shelf: Simulate

Smooths a picture or a number over time: every place follows what comes in with a delay. "rise" is the seconds it takes to follow upwards, "fall" downwards (a short rise and a long fall holds peaks). Where "hold" is above 0.5 the place stands still. 0 follows at once.

## In
- source (any): what to follow
- hold (mono) "mask": where it freezes: above 0.5 a place keeps what it has
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- grid = "full" (one of fine | full | half): how fine it remembers: "half" is coarser and cheaper
- rise = 0.3 (0 to 10): seconds to follow a rise
- fall = 0.3 (0 to 10): seconds to follow a fall
