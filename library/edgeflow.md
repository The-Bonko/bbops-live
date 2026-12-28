# edgeflow: Edge Flow
Shelf: Field

The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing. Wire it into the "flow" of a Vector Blur on "stream" for brush strokes that follow a photo, or into a Point Flow for points that walk along the contours. "smooth" is how far a direction reaches from its edge and how calm the whole field is. Every arrow is as long as "strength"; "sure" tells how clear the direction is in a place.

## In
- source (mono): the picture whose lines it follows: a photo, a film, a mask, a noise
- every slider with a number, as "p:<name>"

## Out
- out (vector) "direction"
- sure (mono)

## Sliders (name = start value, range)
- smooth = 24 (1 to 300): how far it looks around, in pixels: more is a calmer field with longer lines, less follows every small edge
- strength = 100 (0 to 2000): how long every arrow is, in pixels a second for what moves along it
- turn = 0 (-180 to 180): turns every arrow, in degrees: 90 goes across the edges instead of along them
- grid = "half" (one of full | half | quarter): the resolution it works at: a direction is a soft thing, so half is nearly always enough

## Used in
- recipe "Brush strokes along a photo"
- recipe "Pixel sort along the picture"
- example "Fingerprint: stripes that flow around a word, a period apart, splitting where the flow turns"
- example "Cobbles: rows of tiles that bend around a word, laid along the flow of its outline"
