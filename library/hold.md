# hold: Hold
Shelf: Simulate

Keeps a number until it is time for a new one. With mode "event" it takes the number at "source" each time something happens in "event" (see Toggle); with "timer" every few seconds. Behind a Wander it makes a random number that changes on every click.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any): the number to take (of a field: the number at the middle of the canvas)
- event (any): an age that falls back to 0 on an event, or a level (mode "event")
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level | timer): "event": an age starts again. "level": a number rises above 0.5. "timer": every few seconds
- every = 1 (0.05 to 60): for "timer": seconds between two takes

## Used in (6, the recipes and the smallest first)
- recipe "Cracks that grow where you click"
- recipe "Burst from the click"
- recipe "A floor that falls where you click"
- recipe "Letters that break where you click"
- example "Tiles: a wall that turns over into another picture"
- example "Cracks: break through a palette of glass"
