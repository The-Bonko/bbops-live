# restart: Restart
Shelf: Utility

Starts the whole work again from its first step when "source" fires (a click on a Button, a cue of a Director, an Event). Everything with memory goes back to step 0: points, blocks, simulations, Counters, Follows, Directors and Events, and every value of the project goes back to its start value. A value of the project with "keep" keeps what it is now, as after a reload: a highscore stays. The step is fixed, so for the same input the round after a restart is the same round. It acts only while the work plays live: not in a render, not while a take is recorded. In scene logic it is a "decide" that ends everything; wire the age of an Idle Pointer or a Director into it for a screen that starts again by itself.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any) "event": the event that starts everything again: an age that falls back to 0 (a click), or a level with mode "level"

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "event" (one of event | level): "event": every click on "source" starts again. "level": when the number on "source" rises past 0.5

## Used in (4, the recipes and the smallest first)
- recipe "A game round"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
