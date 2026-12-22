# volumedeform: Volume Deform
Shelf: Volume

Twists, bends and warps a solid: letters that lie round a ring, a bar that is wrung, a word that flows as under water ("warp"). Its colours and a texture on the object go along. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. It twists first and bends the twisted shape then; for the other way round put two behind each other. A Volume Displace behind it gives dents that bend along.

## In
- volume (volume): the solid that is twisted and bent
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- twist = 0 (-3600 to 3600): how far one end is turned against the other, in degrees
- bend = 0 (-360 to 360): how far it is bent, in degrees: 180 is half a ring, 360 a whole one. For a ring that closes, set "length" to how long the shape is
- warp = 0 (0 to 400): lets the whole shape flow, as seen through moving water: how far a place is pushed at most, in pixels. Its colours and its material flow along. It costs three noises for every step of a ray, and a ray takes shorter steps: raise "steps" of the Volume Surface when holes show
- warpSize = 30 (0.5 to 400): how large the waves of "warp" are, in % of the canvas height
- warpSpeed = 0.3 (0 to 10): how fast "warp" flows: 0 stands still
- axis = "x" (one of x | y | z): what is the length of the shape: x from left to right (a word), y from top to bottom (a tower), z from front to back
- direction = 0 (-180 to 180): to which side it bends, in degrees around its length. For x and z: 0 is upwards, 90 towards you or sideways. For y: 0 is to the right
- length = 60 (0.1 to 1000): over how long a stretch it twists and bends, in % of the canvas height. What sticks out at the ends goes on straight
- middle = 0 (-500 to 500): where the middle of that stretch is, along the shape, in % of the canvas height: 0 is the middle of the shape
- attach = "object" (one of object | world): "object": it bends along its own axes, also when a Shape 3D or an Extrude is moved or turned. "world": along those of the canvas, from its middle, so a shape that moves goes through the bend. Behind a Volume Combine it is always the world

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"twist":90}

## Used in
- example "Deform: a word that is wrung, slowly"
- example "Lava lamp: a word in goop"
