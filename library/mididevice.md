# mididevice: MIDI Device
Shelf: Input

A whole MIDI controller in one node. "k0" to "k15" are sixteen knobs or faders in a row: k0 is the controller number "first", k1 the next, and so on. "last" is the key that was struck last (0 to 1 over the keyboard), "velocity" is how hard, "gate" is 1 while any key is down, "bend" is the pitch wheel from -1 to 1, "touch" is the pressure on the keys after they are down, and "age" is the seconds since a key was struck. Switch "learn" on and turn one knob: "first" becomes its number. A MIDI In is the same for one control. Nothing comes in without a device, and a render hears none: everything is 0.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- k0 (value)
- k1 (value)
- k2 (value)
- k3 (value)
- k4 (value)
- k5 (value)
- k6 (value)
- k7 (value)
- k8 (value)
- k9 (value)
- k10 (value)
- k11 (value)
- k12 (value)
- k13 (value)
- k14 (value)
- k15 (value)
- last (value)
- velocity (value)
- bend (value)
- touch (value)
- gate (value)
- age (value) "event"

## Sliders (name = start value, range)
- first = 1 (0 to 127): the controller number of k0; the other fifteen follow it
- channel = 0 (0 to 16): 0 hears every channel, 1 to 16 only that one
- learn = "off" (one of off | on): on: the next knob you turn sets "first" (and the channel)
