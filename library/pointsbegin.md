# pointsbegin: Points Begin
Shelf: Points
Write "version": 2 beside its "type"

The start of a block for points: points that remember where they are. It gives every point as its Points End left it one step ago, so the nodes between the two (Point Force, Point Flow, Point Collide) change points that keep moving. A point is born from "source" (a Point Pattern, a Scatter, Points on Edge): on the first step, and again when its life is over. With "birth" on "rate" points come one after another, so many per second, and a point whose life is over waits for its turn. "mask" says where points may be born; "colour" gives a point the colour of a picture at the place where it is born, and it keeps that colour. Without its Points End it only passes the source on, and the node says so.

It is one of a pair: give it "block": "<id of its Points End>" beside its "type", or it remembers nothing.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (points): where points are born, and what they look like then
- mask (mono): where points may be born, read at the place of birth: 1 always, 0 never, in between a chance. Wire a Button or a Value into it to open and close the source
- colour (color): a picture that colours each point at its birth, times the colour of the source; the point carries that colour along
- every slider with a number, as "p:<name>", but spare, count, rate, spread

## Out
- out (points)

## Sliders (name = start value, range)
- number = "of its own" (one of of its own | as source): how many points the block holds: "of its own" is the slider "count", and the points of the source are shared out over them. "as source" is one for every point of the source: each keeps its own place in the row, also when it is born again, and there are more or fewer when the source changes (the letters of a Text)
- spare = 0 (0 to 1048576) [takes no wire] [only when number is as source]: for "as source": rows kept free behind the points of the source, for a node that adds points while the block runs (Point Insert). They wait until such a node fills them
- count = 4000 (1 to 1048576) [takes no wire]: how many points the block holds (at most as many as "points" has room for)
- points = "65536" (one of 1024 | 4096 | 65536 | 262144 | 1048576 | by target): how many points there is room for in the block. More costs memory and time also when "count" is lower, and less room makes every step cheaper: 1024 or 4096 for a few hundred or a few thousand points; about a million is for a computer with a good graphics card. "by target" takes about a million on Desktop and Render and 65536 on Web, where "count" is then a twelfth (a Point Pattern can do the same with its "budget"). Changing it starts the block again
- birth = "all" (one of all | rate): "all" keeps every point in use: born again as soon as its life is over. "rate" makes so many points per second, evenly one after another
- rate = 1000 (0 to 200000) [takes no wire] [only when birth is rate]: for "rate": points per second. No more than "count" divided by "life" can come, so more points at once need a higher count. A mask makes it less
- life = 4 (0 to 60): seconds a point lives before it is born again; 0 lives for ever
- variation = 0.5 (0 to 1): how much shorter some points live: 0 gives all the same life
- stagger = 1 (0 to 1): how spread out the first births are: 0 starts all points at once, 1 spreads them over one life
- speed = 0 (0 to 2000): how fast a point leaves, in pixels per second
- leave = "direction" (one of direction | normal): which way a point leaves: "direction" the way below, "normal" the way the point of the source faces (out of an edge or a sphere; a Point Normal makes one)
- spread = 0 (0 to 180) [takes no wire] [only when leave is normal]: for "normal": how far the ways spread around it, in degrees: 0 is straight along it, 180 is any way
- direction = -90 (-180 to 180): which way it leaves, in degrees: 0 is to the right, -90 is up
- cone = 360 (0 to 360): how wide the directions spread, in degrees: 360 is all around
- seed = 1 (0 to 99): another seed, other chances

## Used in (35, the recipes and the smallest first)
- recipe "Points that gather round the mouse"
- recipe "Differential growth"
- recipe "Flock"
- recipe "It spreads from point to point"
- recipe "Trails of light"
- recipe "Cards you can grab and throw"
- recipe "Particle life"
- recipe "It rests, and wakes when touched"
- recipe "Click and they fall into place"
- recipe "Letters that bounce off a shape"
- recipe "Collect with a hit"
- recipe "Burst from the click"
- and 23 more
