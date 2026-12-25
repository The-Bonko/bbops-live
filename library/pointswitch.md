# pointswitch: Point Switch
Shelf: Points

One of up to four sets of points, by a number: 0 is "a", 1 is "b", 2 is "c", 3 is "d", and past the last one it starts again, so a Counter on a tap goes round. Every point takes the place, size, turn and colour of the point with its own number in the chosen set; which letter it is stays that of "a". Wire the same text in two or three Texts with another layout into the sets. It jumps: put a Point Delay with "follow: spring" behind it, and the points fly to the new places one after another, with a little overshoot.

## In
- a (points): the set for 0, and the points that come out: as many, with their own letters and numbers
- b (points): the set for 1: point 1 to point 1 of "a"; with fewer points they are shared
- c (points): the set for 2: point 1 to point 1 of "a"; with fewer points they are shared
- d (points): the set for 3: point 1 to point 1 of "a"; with fewer points they are shared
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- pick = 0 (0 to 1000): which set: 0 is "a", 1 is "b", and so on. Past the last set that is wired it starts again at "a", so a Counter can count on for ever

## Used in
- example "Point Switch: a headline that sets itself anew on every tap"
