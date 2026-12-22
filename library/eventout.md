# eventout: Event Out
Shelf: Page

Tells the page when something happens: every time "source" fires (see Toggle), the document gets the event "bbops-live:event" with { name, count, value } in its detail, for a kiosk that has to navigate or a page that listens. It also gives the number of times it fired. It looks a few times per second.

## In
- source (any): an age that falls back to 0 on an event, or a level
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- name = "event" (text): the name the page hears it by
- mode = "event" (one of event | level): "event": an age starts again. "level": a number rises above 0.5
