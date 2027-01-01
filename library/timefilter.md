# timefilter: Time Filter
Shelf: Simulate

Smooths a picture or a number over time: every place follows what comes in with a delay. "rise" is the seconds it takes to follow upwards, "fall" downwards (a short rise and a long fall holds peaks). Where "hold" is above 0.5 the place stands still. 0 follows at once. With "as" on "spring" every place goes to what comes in as on a spring: it shoots past and swings back. On "change" it gives what differs from a moment ago: only what moves shows. A plain number (the "hover" of a Button, a Value) it follows as one number (Follow), in about "time" seconds.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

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
- between = "straight" (one of straight | smooth): how it is read between its cells: "straight" (each cell to the next, the cells can show as diamonds when it is made larger) or "smooth", round and a little softer; with a Sharp Edge after it a soft mask becomes sharp again
- as = "follow" (one of follow | spring | change | steady): "follow" goes after what comes in, smoothly. "spring" goes after it as on a spring, in the time of "rise": it shoots past and swings back ("bounce"). "change" gives how much a place differs from what it was a moment ago ("rise" and "fall" are how long that moment is): what stands still is black. "steady" calms a picture that flickers or crawls (noisy steps, a dither, a grain that moves) without the smear of "follow": what it kept is held within what comes in around each place, so what moves follows at once and only the noise is smoothed ("rise" is how long it smooths; it asks the input nine times)
- bounce = 0.5 (0 to 1) [only when as is spring]: for "spring": how far it shoots past. 0 arrives without swinging, 1 keeps swinging for a long time
- time = 0.5 (0.05 to 5): a plain number: about how many seconds it takes to get there

## Used in (6, the recipes and the smallest first)
- recipe "Scroll turns it"
- recipe "A button that reacts"
- recipe "A click that changes it"
- recipe "A key that lights it up"
- recipe "Only the first click, or one later"
- recipe "The camera follows and shakes"
