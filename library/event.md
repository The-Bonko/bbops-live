# event: Event
Shelf: Utility

The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a Page In), and one comes out, as an age that falls back to 0 and a count, like a click. "mode" says which get through. any: every one of them. once: only the first, until "reset" fires. gate: only while "open" is above 0.5. every: every n-th one. delay: "delay" seconds later, and a new one before that starts the wait again (it comes once, after the last). A plain number counts as an event when it rises past 0.5. It is worked out at every fixed step, as a Director is; a click that only the video card knows counts four steps later, so a session plays back exactly. In scene logic (feel > decide > move > state) it is a "decide" without states: for what has states, a Director; on the card a Toggle, Counter or Hold does the same for numbers.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- a (value) "event": an event: an age that falls back to 0 (a click), or a number that rises past 0.5
- b (value) "event": an event: an age that falls back to 0 (a click), or a number that rises past 0.5. Every one counts, as one more
- c (value) "event": an event: an age that falls back to 0 (a click), or a number that rises past 0.5. Every one counts, as one more
- d (value) "event": an event: an age that falls back to 0 (a click), or a number that rises past 0.5. Every one counts, as one more
- open (value): for "gate": events get through while this is above 0.5. Nothing wired: always
- reset (value) "event": starts again: "once" lets the next one through, "every" counts from 0 and a "delay" that waits is called off
- no slider takes a wire

## Out
- age (value) "event"
- count (value)

## Sliders (name = start value, range)
- mode = "any" (one of any | once | gate | every | delay): which events get through: any, once (the first until reset), gate (while open), every (the n-th), delay (later, the last of a quick row)
- n = 2 (1 to 100) [takes no wire] [only when mode is every]: for "every": one of so many gets through, the n-th, the 2n-th and so on
- delay = 0.5 (0 to 60) [takes no wire] [only when mode is delay]: for "delay": the seconds it waits, in steps of 1/60

## Used in (6, the recipes and the smallest first)
- recipe "Only the first click, or one later"
- recipe "A game round"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
