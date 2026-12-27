# eventout: Event Out
Shelf: Page

Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name, count, value } in its detail, for a kiosk that has to navigate or a page that listens. It also gives the number of times it fired. It looks a few times per second. Inside the project it is heard as well: every Page In with the same name, here or in a comp a Comp node shows, gives that count at the next step (four steps later when what fires it is known only to the video card), and its age starts again.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any) "event": an age that falls back to 0 on an event, or a level

## Out
- out (value)

## Sliders (name = start value, range)
- name = "event" (text): the name the page hears it by
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
