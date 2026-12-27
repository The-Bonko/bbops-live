# accumulate: Accumulate
Shelf: Simulate

Adds up the number at "source" over time: 90 at the source is 90 more after every second. A number that says how fast becomes one that says how far, so a level of sound can turn a thing round. It goes back to 0 when something happens in "reset" (see Toggle): with nothing at "source" it then counts the seconds since.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any): how much is added every second (of a field: the number at the middle of the canvas)
- reset (any) "event": an age that falls back to 0 on an event, or a level: back to 0
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level): what "reset" listens to. "event": an age starts again. "level": a number rises above 0.5
- start = 0 (-1000 to 1000): where it begins
