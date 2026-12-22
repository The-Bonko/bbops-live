# cameramix: Camera Blend
Shelf: Points

Moves between several cameras (up to 8): "at" 0 is the first, 1 is the last, and in between the picture glides from one camera to the next along the list. Wire a Time, an Oscillator, a click or a level of the sound into "at". The numbers of the cameras are mixed (angles too, straight from one to the other); the kind ("orbit" or "free") is the first one's.

## In
- cam1 (camera): camera number 1 of the list
- cam2 (camera): camera number 2 of the list
- cam3 (camera): camera number 3 of the list
- cam4 (camera): camera number 4 of the list
- cam5 (camera): camera number 5 of the list
- cam6 (camera): camera number 6 of the list
- cam7 (camera): camera number 7 of the list
- cam8 (camera): camera number 8 of the list
- every slider with a number, as "p:<name>"

## Out
- out (camera)
- at (value)

## Sliders (name = start value, range)
- at = 0 (0 to 1): 0 is the first camera, 1 the last; in between it glides along the list
