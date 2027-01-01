# counter: Counter
Shelf: Simulate

Counts events: "add" is added each time something happens in "event" (see Toggle). It runs from "min" to "max"; past the end it wraps round (to pick one of a few things in turn: wire it into the "pick" of a Switch), stops, or goes on. "reset" sets it back to "start".

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- event (any): an age that falls back to 0 on an event, or a level
- reset (any) "event": the same, to start again
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
- end = "wrap" (one of wrap | stop | free): what happens past min and max
- start = 0 (-1000 to 1000): where it begins and returns to
- add = 1 (-100 to 100): how much one event adds
- min = 0 (-1000 to 1000): the lowest it counts to
- max = 3 (-1000 to 1000): the highest it counts to

## Used in (7, the recipes and the smallest first)
- recipe "The next text at every click"
- recipe "A trigger area"
- example "Poster wall: pull a poster off, and the next one hangs there"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
- example "Cracks: break through a palette of glass"
