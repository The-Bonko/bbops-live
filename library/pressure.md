# pressure: Pressure 2D
Shelf: Simulate

Makes a flow behave as a fluid: where it piles up it is pushed aside, so it curls, and it goes around walls. "flow" is the flow put right, "pressure" the push itself. Put it at the end of a block that moves a flow along itself, with a Cache in front of it (it asks the flow many times). A Trail along that flow is then smoke or ink. Dive into a Smoke to see the whole of it.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- flow (vector): the flow to put right, in pixels per second
- walls (mono) "mask": where nothing flows: every place above 0.5
- source (mono) "mask": where the flow wells up (see "blow")
- every slider with a number, as "p:<name>"

## Out
- flow (vector) "flow"
- pressure (mono)

## Sliders (name = start value, range)
- blow = 1.2 (-10 to 10): how hard the flow wells up at "source"; below 0 it is drawn in there. 0 is off
