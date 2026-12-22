# toggle: Toggle
Shelf: Simulate

Flips between 0 and 1 each time something happens. Wire an age into "event" (the "click" of a Pointer, the "age" of a Key or a Trigger), or with mode "level" any number that rises above 0.5.

## In
- event (any): an age that falls back to 0 on an event (mode "event"), or a level (mode "level")
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
- start = "off" (one of off | on): what it is before anything happened

## Used in
- recipe "A click that changes it"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
- example "Cracks: break through a palette of glass"
