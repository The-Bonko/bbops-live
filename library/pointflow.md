# pointflow: Point Flow
Shelf: Points

Lets points go along with a flow, between Points Begin and Points End: each point reads the direction at its own place and takes over that speed, sooner or later. Wire the "flow" of a Noise into it, or the direction of a Distance.

## In
- points (points): the points to carry along
- flow (vector): a direction (x, y) per place; its length is the speed, times "speed"
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- speed = 120 (-2000 to 2000): pixels per second for a direction of length 1
- follow = 4 (0 to 60): how fast a point takes over the flow: low is lazy and overshoots bends, high follows at once
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it
