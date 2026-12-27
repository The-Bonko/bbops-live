# oscin: OSC In
Shelf: Input

A number that comes in over OSC, such as a fader of TouchOSC or a sensor. A browser cannot hear OSC itself: start the bridge beside it with node tools/oscbridge.mjs, which hears OSC on UDP port 9000 and hands it to the page. "address" is the OSC address, such as /1/fader1; "argument" which of its numbers (0 is the first). Until something comes in it gives "value", and a render never hears OSC: it gives "value" too. "age" is the seconds since a message came.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (value)
- age (value) "event"

## Sliders (name = start value, range)
- address = "/fader" (text): the OSC address it listens to, such as /1/fader1
- argument = 0 (0 to 15): which number of the message: 0 is the first (an accelerometer sends x, y and z as 0, 1 and 2)
- value = 0 (-1000 to 1000): what it gives until a message comes
- bridge = "ws://localhost:9001" (text): where tools/oscbridge.mjs listens for the page (a WebSocket address). Start it with node tools/oscbridge.mjs; it hears OSC on UDP port 9000 and sends to 127.0.0.1:9002
