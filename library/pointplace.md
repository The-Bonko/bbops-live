# pointplace: Point Place
Shelf: Points

Puts every point where the point of "places" with the same row stands; its size, colour and the rest stay its own. "amount" says how far: 1 there, 0 where it was. Rows that "places" does not have stay where they are. In front of a Points Begin it gives a simulation a start that was worked out before: let it run, keep its places in a Table (node tools/bakeplaces.mjs does that) and wire the Table into "places", so a swarm that needs seconds to settle starts settled. "home" goes along when "home" is on, so a spring keeps the new place.

## In
- points (points): the points that move: a Point Pattern, the letters of a Text, the source of a Points Begin
- places (points): where they go, row for row: a Table of kept places (x and y), a Point Pattern, other letters
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- amount = 1 (0 to 1): how far the points go to their places: 1 there, 0 where they were
- depth = "keep" (one of keep | take): their depth (z): kept as it was, or taken from the places as well
- home = "on" (one of on | off): the place a point springs back to (a Point Target on "home", a Point Relax) goes along, or stays where it was
- colour = "keep" (one of keep | take): their colour: kept as it was, or taken from the places as well, row for row (their opacity stays their own). With "amount" at 0 that is all it does: the colours of a Table on points that stand somewhere else
