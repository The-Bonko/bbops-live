# midiin: MIDI In
Shelf: Input

One knob, fader, button or key of a MIDI device, from 0 to 1. The browser asks for the MIDI devices the first time a graph with this node runs (Chrome, Edge and Opera can, Safari cannot). Switch "learn" on and move the knob you want: the node takes its number from it and switches learn off. "gate" is 1 while a key is held or a knob is above 0, "age" is the seconds since it last moved. Until something comes in it gives "value", and a render never hears a device: it gives "value" too.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (value)
- gate (value)
- age (value) "event"

## Sliders (name = start value, range)
- kind = "cc" (one of cc | note | bend | touch | poly): cc: a knob, fader or button. note: a key or pad (it gives how hard it is struck, 0 when it is let go). bend: the pitch wheel, from -1 to 1. touch: the pressure on the keys after they are down (aftertouch). poly: the same for one key, and control says which
- control = 1 (0 to 127): which knob or key: its number from 0 to 127
- channel = 0 (0 to 16): 0 hears every channel, 1 to 16 only that one
- learn = "off" (one of off | on): on: the next knob or key you move on a device sets kind, control and channel
- value = 0 (-1 to 1): what it gives until the device says something, and in a render
