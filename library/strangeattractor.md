# strangeattractor: Strange Attractor
Shelf: Points

Lets points fly along one tangled orbit, between Points Begin and Points End: every point takes its speed from where it is, by three short formulas, and wherever it starts it ends up on the same shape. "system" is which formulas (Thomas, Lorenz, Aizawa, Halvorsen), "size" how large the shape is and "shape" changes how tangled it is. Many points (a Point Pattern on "random 3d") and a Camera show it as a cloud of threads. It sets the speed of the points: put Point Force or Point Collide behind it to push them off their orbit, or give it a "lag" so the forces before it keep counting.

## In
- points (points): the points that fly the orbit
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- every slider with a number, as "p:<name>", but damp, rho, alpha, arm

## Out
- out (points)

## Sliders (name = start value, range)
- system = "thomas" (one of thomas | lorenz | aizawa | halvorsen): "thomas": a soft knot of loops, the same on every axis. "lorenz": the butterfly, two wings it hops between. "aizawa": a ball with a tube through it. "halvorsen": three arms that wind around each other
- size = 28 (0.5 to 2000): how many pixels one unit of the formulas is: larger makes the whole shape larger. A good start: Thomas 28, Lorenz 10, Aizawa 140, Halvorsen 18
- speed = 1 (-10 to 10): how fast the points go along the orbit: 1 is a calm pace for every system; negative flies it backwards, and then the points leave it
- damp = 0.19 (0.02 to 0.5) [takes no wire] [only when system is thomas]: for "thomas": low is tangled and fills space, near 0.21 it closes into a few clean loops
- rho = 28 (10 to 80) [takes no wire] [only when system is lorenz]: for "lorenz": 28 is the butterfly; lower settles into one wing, higher makes it wilder
- alpha = 0.95 (0.5 to 1.1) [takes no wire] [only when system is aizawa]: for "aizawa": how far the tube reaches out of the ball
- arm = 1.89 (1.2 to 2.4) [takes no wire] [only when system is halvorsen]: for "halvorsen": lower gives longer, wilder arms; higher draws them in
- x = 50 (-100 to 200): the middle of the shape, in % of the canvas width
- y = 50 (-100 to 200): the middle of the shape, in % of the canvas height
- depth = 0 (-1000 to 1000): the middle of the shape towards you, in % of the canvas height
- lag = 0 (0 to 10): how many seconds a point takes to fall into the speed of the orbit: 0 at once (the speed is the orbit, whatever came before), more is lazier, so pushes of the nodes before it last a while
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it

## Used in (1, the recipes and the smallest first)
- example "Attractor: forty thousand points on one tangled orbit"
