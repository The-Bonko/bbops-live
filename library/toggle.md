# toggle: Toggle
Shelf: Simulate

Flips between 0 and 1 each time something happens. Wire an age into "event" (the "click" of a Pointer, the "age" of a Key or a Trigger), or with mode "level" any number that rises above 0.5.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- event (any): an age that falls back to 0 on an event (mode "event"), or a level (mode "level")

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
- start = "off" (one of off | on): what it is before anything happened

## Used in (5, the recipes and the smallest first)
- recipe "A click that changes it"
- recipe "Only the first click, or one later"
- recipe "Click and they fall into place"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
- example "Cracks: break through a palette of glass"
