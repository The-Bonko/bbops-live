# surfacewalk: Surface Walk
Shelf: Points

Lets points crawl over the surface of a volume, between Points Begin and Points End: ants over a model, drops that run down, paint that creeps. A point lands on the surface nearest to it, keeps to it and turns where it goes by a noise ("wander"); "fall" pulls it downhill. For the trail it leaves: Points to Volume behind the Points End, into "source" of a Surface Flow with "speed" 0 and "from: source".

## In
- points (points): the points that walk
- volume (volume): the shape they walk over: a Mesh In, a Shape 3D, an Extrude
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- speed = 60 (0 to 2000): how fast they walk, in pixels a second
- wander = 2 (0 to 40): how much they turn on their way: 0 goes straight on
- turns = 60 (1 to 2000): how far apart the turns are, in pixels
- fall = 0 (0 to 1): how much they are pulled downhill: at 1 they run straight down as drops, slow down where it turns flat and stop at the bottom
- lift = 0 (-50 to 200): how far above the surface they walk, in pixels
- seed = 0 (0 to 1000): another noise for the turns
