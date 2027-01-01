# pointforce: Point Force
Shelf: Points

Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point ("force"), a pull towards a place (negative pushes away: a burst) and a spin around that place (an orbit, a whirlpool). The section Noise adds a noise in space, read at the place of each point (x, y and z), so points swirl without a picture wired in. It changes their speed, not their place. With a shape wired into "volume" it pulls points to that shape in space (section Volume): a swarm around a logo, sparks that cling to a letter. One Point Force does all of these at once. A second one is only needed for another "mask", a second picture in "force", or a second place to pull to.

## In
- points (points): the points to push
- force (vector) "direction": a direction (x, y) per place, for example the "flow" of a Noise; scaled by "strength"
- mask (mono): where it works, read at the place of each point: 1 is fully, 0 not at all
- volume (volume): a shape in space that pulls the points to it: a Shape 3D, an Extrude, a Mesh In, a Volume Combine. See the section Volume
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- x = 0 (-2000 to 2000): steady push to the right, in pixels per second, each second
- y = 300 (-2000 to 2000): steady push downwards (gravity), in pixels per second, each second
- unit = "pixels" (one of pixels | %): what "x", "y", "z", "strength", "pull", "spin", "push" and "attract" counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)
- z = 0 (-2000 to 2000): steady push towards you (depth, for a Camera)
- strength = 200 (0 to 4000): for "force": how hard a direction of length 1 pushes. A field wired into it is read at the place of every point: a Falloff pushes only near it
- most = 0 (0 to 100000): for "force": it never pushes harder than this, so a fast mouse gives no blow; 0 is no limit
- pull = 0 (-4000 to 4000): how hard points are pulled towards the place below; negative pushes them away
- px = 50 (0 to 100): the place, in % of the canvas width
- py = 50 (0 to 100): the place, in % of the canvas height
- spin = 0 (-4000 to 4000): how hard points are turned around the place above, across the way to it: positive turns clockwise as you see it, negative the other way. With some "pull" as well they orbit it, with drag on the Points End they settle into a whirlpool; a Falloff in "mask" keeps it near the place
- pz = 0 (-1000 to 1000): the place, towards you, in % of the canvas height. Until this is set or wired the pull works across the canvas only and leaves the depth of a point alone
- reach = 10 (0.1 to 1000): how far this force works towards you and away from you, in % of the canvas height, around the depth of the place above. A mask is flat and counts at every depth; with this a floor can throw what lies on it and leave what is in the air alone. Until this is set or wired it works at every depth
- noise = "off" (one of off | curl | turbulent | vortex | warped curl): "curl" swirls and keeps the points spread, "turbulent" draws them together into strands, "vortex" is separate eddies with calm between them, "warped curl" is folded streams and long threads
- push = 200 (0 to 8000): how hard the noise pushes, in pixels per second, each second; with more "drag" on the Points End the points follow it more closely
- nscale = 220 (5 to 4000): the size of the swirls, in pixels
- nspeed = 0.3 (0 to 5): how fast the pattern changes (0 stands still)
- nlayers = "2" (one of 1 | 2 | 3 | 4 | 5): how many layers of finer swirls are added, each half as large and half as strong; every layer costs as much again
- nwarp = 1 (0 to 4): for "warped curl": how far the streams are folded
- nstretch = 1 (0.1 to 20): draws the pattern out along "angle": 4 is four times as long
- nangle = 0 (-180 to 180): for "stretch": which way, in degrees (0 is sideways, 90 is down)
- nevolve = "morph" (one of morph | flow): how it changes in time: "morph" becomes another pattern, "flow" turns its swirls where they are
- nseed = 1 (0 to 99): another seed is another pattern
- attract = 800 (-8000 to 8000): for "volume": how hard points are pulled to the shape, in pixels per second, each second; negative pushes them away from it
- aim = "surface" (one of surface | inside): for "volume": "surface" pulls points onto the skin of the shape, from outside and from inside, so they gather on it; "inside" pulls only the points outside it in and leaves those inside free, so they fill it
- range = 0 (0 to 4000): for "volume": from this far away the pull fades out, in pixels, so only what comes near is caught; 0 pulls from everywhere
- hold = 0 (0 to 60): for "volume": near the shape it takes away the speed towards it and away from it, so points stop swinging through it and drift over it instead (with a Noise or "spin" they swarm); 0 lets them swing
- drag = 0 (0 to 60): for "volume": near a shape that moves by itself (a Model bent by its pins, a Transform with keys or a wire) points take on its speed there, so a figure that walks through a swarm drags it along and leaves a wake. How fast they take it on, each second; it fades over about 3% of the canvas height outside the shape. 0 does not
- as = "push" (one of push | wind): "push" moves every point as hard. "wind" makes the pushes above the speed of the air, in pixels per second, and only presses on what stands across it: the side of a Hold Together on "sheet", or the way a point faces. Give the weight (gravity) a Point Force of its own then
- catch = 6 (0 to 60) [only when as is wind]: for "wind": how well it catches the wind: a sail 10, a net 1. It also slows down what falls flat, as a leaf
- weight = 1 (0 to 1): how much this node counts: 1 is fully, 0 is off; with a mask the two are multiplied
- maskat = "place" (one of place | home | its number | the rest of its number): where a point reads the mask: where it is now, or at its home (where it was made or born), so a point that was let go stays let go wherever it flies. "its number" needs no mask: a number of the point itself says how much it counts, such as the "t" of a Stagger inside the block, so points are let go one after another; "the rest of its number" is 1 minus that, for the node that holds the others
- maskname = "t" (text): for "its number": the name of the number, as a Stagger or a Point Attribute writes it

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (26, the recipes and the smallest first)
- recipe "Points that gather round the mouse"
- recipe "Flock"
- recipe "Trails of light"
- recipe "It rests, and wakes when touched"
- recipe "Click and they fall into place"
- recipe "Letters that bounce off a shape"
- recipe "Burst from the click"
- recipe "A floor that falls where you click"
- recipe "Glass that breaks and falls"
- recipe "Letters that break where you click"
- example "Points that draw the way they have come, in ink"
- example "Motion blur: points in a curl"
- and 14 more
