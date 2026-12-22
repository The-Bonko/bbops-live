# pointcollide: Point Collide
Shelf: Points

Keeps points out of a shape, or inside it, between Points Begin and Points End. It needs a distance: the "distance" of a Shape or of a Distance node (negative inside). A point that gets in is put back on the edge and bounces.

## In
- points (points): the points that collide
- distance (mono): how far each place is from the edge, in pixels, negative inside
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- volume (volume): a volume to collide with in space, in the place of the distance: a Shape 3D, an Extrude, a Points to Volume
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- keep = "outside" (one of outside | inside): "outside" makes the shape an obstacle, "inside" makes it a container
- bounce = 0.5 (0 to 1): how much speed is left after a bounce: 0 sticks, 1 bounces for ever
- slide = 0.9 (0 to 1): how much speed along the edge is left: 0 stops, 1 slides freely
- margin = 0 (-50 to 200): keeps points this far from the edge, in pixels
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it

## Used in
- example "Points with memory: a crowd that makes room"
