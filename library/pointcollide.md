# pointcollide: Point Collide
Shelf: Points

Keeps points out of a shape, or inside it, between Points Begin and Points End. It needs a distance: the "distance" of a Shape or of a Distance node (negative inside). A point that gets in is put back on the edge and bounces. "edges" makes the sides of the canvas walls as well (or all four edges), at any format, with or without a distance: a point stays inside by its own size. "wrap" lets a point that leaves at one edge come back at the other. "hits" writes how hard a point last hit something as a number of its own, which fades: a Point Style colours what was hit, a Point Kill with "its number" ends it there.

## In
- points (points): the points that collide
- distance (mono): how far each place is from the edge, in pixels, negative inside
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- volume (volume): a volume to collide with in space, in the place of the distance: a Shape 3D, an Extrude, a Points to Volume
- every slider with a number, as "p:<name>", but hard, fades

## Out
- out (points)

## Sliders (name = start value, range)
- keep = "outside" (one of outside | inside): "outside" makes the shape an obstacle, "inside" makes it a container
- bounce = 0.5 (0 to 1): how much speed is left after a bounce: 0 sticks, 1 bounces for ever
- slide = 0.9 (0 to 1): how much speed along the edge is left: 0 stops, 1 slides freely
- margin = 0 (-50 to 200): keeps points this far from the edge, in pixels
- carry = 0 (0 to 1): for "volume": how much of the speed of a shape that moves by itself (a Model bent by its pins, a Transform with keys or a wire) the points near it take along, each step a part: a hand that sweeps through sand pulls a wake behind it. A shape that moves always pushes what it hits, whatever this says; 0 takes nothing along
- reach = 30 (0 to 400): for "carry": how far from the surface points are still taken along, in pixels; it fades out to there
- edges = "off" (one of off | sides | all | wrap): the edges of the canvas as walls, whatever its format: "sides" the left and the right one (a floor or a Shape does the rest), "all" the top and the bottom as well. A point stays inside by its size (at most a quarter of the canvas), plus "margin". "wrap" is no wall: a point that goes out at one edge comes in at the other, so a swarm never piles up at a side (a line drawn through its points then jumps across)
- hits = "off" (one of off | on): "on" writes how hard each point last hit the shape or an edge, as a number of its own (see "name"): 1 for a blow of "hard" or more, fading back to 0. Point Style, Ramp, Point Kill ("its number") and Point Value read it
- hitname = "hit" (text) [only when hits is on]: the name of the number it writes
- hard = 600 (1 to 8000) [takes no wire] [only when hits is on]: a blow at this speed or faster counts as 1, in pixels per second
- fades = 0.5 (0 to 10) [takes no wire] [only when hits is on]: how many seconds a hit takes to fade to about a third
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it

## Used in (11, the recipes and the smallest first)
- recipe "Flock"
- recipe "Particle life"
- recipe "Letters that bounce off a shape"
- recipe "Letters that break where you click"
- example "A photo that cracks and falls in a heap of shards"
- example "Points with memory: a crowd that makes room"
- example "A word that falls apart into letters"
- example "Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it"
- example "Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along"
- example "Loose words: they rest, wake when touched, can be thrown and fall into order"
- example "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row"
