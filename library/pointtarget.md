# pointtarget: Point Target
Shelf: Points

Brings every point to a place of its own, between Points Begin and Points End. "to" says where: "home" is where the point was born, "points" is the point with the same number in the points wired into "target" (a grid of points becomes a circle), "place" is one place for all. "how" says in which way: "spring" is an elastic band that overshoots a little, "steer" flies there and slows down so it arrives without overshooting, "force" is a steady pull that keeps swinging. The mask lets go: where it is 0 the point is free for the other nodes of the block.

## In
- points (points): the points to bring somewhere
- target (points): for "points": where they go, point 1 to point 1; with fewer targets than points they are shared
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- to = "home" (one of home | points | place): where the points go: their place of birth, the points wired into "target", or one place
- how = "spring" (one of spring | steer | force): "spring": an elastic band. "steer": flies there and arrives without overshooting. "force": a steady pull
- along = "all" (one of all | depth): "depth": only towards you and away from you. The point is free in the picture and keeps its depth, so a flat thing that tumbles stays facing you
- stiffness = 40 (0 to 400): for "spring": how tight the band is: higher comes back faster
- damping = 8 (0 to 60): for "spring": how fast the swinging stops; from about twice the root of "stiffness" it does not overshoot (13 for 40)
- speed = 600 (0 to 8000): for "steer": how fast it flies, in pixels per second
- follow = 8 (0.1 to 60): for "steer": how fast it turns towards its target: low makes wide bends
- arrive = 80 (1 to 2000): for "steer": from this many pixels away it slows down (from further away when it is fast and turns slowly)
- strength = 600 (-8000 to 8000): for "force": how hard it pulls, in pixels per second, each second; negative pushes away
- x = 50 (0 to 100): for "place": in % of the canvas width
- y = 50 (0 to 100): for "place": in % of the canvas height
- z = 0 (-300 to 300): for "place": how far towards you, in % of the canvas height
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it

## Used in (14, the recipes and the smallest first)
- recipe "Click and they fall into place"
- recipe "Burst from the click"
- recipe "A floor that falls where you click"
- recipe "Glass that breaks and falls"
- recipe "Letters that break where you click"
- example "Splats: a glazed ring blown to dust"
- example "Kinetic type: letters that let go and come back"
- example "Points with memory: a picture that lets go"
- example "Points with memory: a crowd that makes room"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
- example "Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along"
- example "Loose words: they rest, wake when touched, can be thrown and fall into order"
- and 2 more
