# pagerole: Page Role
Shelf: Page

The elements of a web page that have a role, as a mask: 1 inside, 0 outside. "obstacle" is what something goes around (large text counts as its letters), "source" where it comes from, "target" where it goes. "trigger" is 1 inside an element that has fired, when it came into view or was clicked; "age" then is the seconds since the last one fired.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (mono) "mask"
- age (value)

## Sliders (name = start value, range)
- role = "obstacle" (one of obstacle | source | target | trigger): which elements: the word in their data-live on the page
