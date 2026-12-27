# oscout: OSC Out
Shelf: Input

Sends an OSC message every time "source" fires (see Toggle), with the number of times it fired: to TouchDesigner, Max, a light desk. It goes through the bridge, node tools/oscbridge.mjs, which sends it on to UDP 127.0.0.1:9002 (or where --send says). The page hears it too, as the event "bbops-live:event" of an Event Out. It looks a few times per second.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any) "event": an age that falls back to 0 on an event, or a level

## Out
- out (value)

## Sliders (name = start value, range)
- name = "/bbops/event" (text): the OSC address it sends to, such as /scene/next
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
- bridge = "ws://localhost:9001" (text): where tools/oscbridge.mjs listens for the page (a WebSocket address). Start it with node tools/oscbridge.mjs; it hears OSC on UDP port 9000 and sends to 127.0.0.1:9002
