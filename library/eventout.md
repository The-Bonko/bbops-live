# eventout: Event Out
Shelf: Page

Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name, count, value } in its detail, for a kiosk that has to navigate or a page that listens. It also gives the number of times it fired. It looks a few times per second. Inside the project it is heard as well: every Page In with the same name, here or in a comp a Comp node shows, gives that count at the next step (four steps later when what fires it is known only to the video card), and its age starts again.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any) "event": an age that falls back to 0 on an event, or a level
- value (value): what a Page In and a value of the project with this name are set to when it fires, inside the project; without it they get the count. A number only the video card knows is the one of four steps before

## Out
- out (value)

## Sliders (name = start value, range)
- name = "event" (text): the name the page hears it by
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5

## Used in (4, the recipes and the smallest first)
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
