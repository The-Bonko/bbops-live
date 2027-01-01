# lightsrc: Light
Shelf: Light

A lamp. It makes no picture: wire "light" into the "light" input of a Light Cast, which lights a flat picture with it, or of a Shade, which lights what has depth. "point" is a lamp that hangs above the canvas: drag it on the canvas, or wire a Pointer or a Wander into "pos". "sun" shines from one direction everywhere. Lights in a row add up: wire one Light into the "lights" of the next (up to 8). With points in "points" it is a lamp at each of the first points: fireflies, sparks, the bars of a spectrum.

## In
- lights (light): other lights: this one is added to them
- points (points): a lamp at each of the first points ("lamps" says how many), instead of one at x and y: at its place and its z, in its colour times the colour of the Light. A point that is not there gives no light
- pos (vector): where a point light hangs, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y
- gobo (color): a stencil in front of the lamp, for a Shade and a Fog: a Text, a Stripes, a Noise, a film. It lies in the canvas, and the light goes through where it is bright, in its colour, as from a projector. Hang the Light behind the canvas (its "z" below 0) for beams towards you in a Fog
- every slider with a number, as "p:<name>"

## Out
- light (light)

## Sliders (name = start value, range)
- kind = "point" (one of point | sun): point: a lamp at a place above the canvas. sun: light from one direction, the same everywhere
- x = 35 (0 to 100): where the lamp hangs, in % of the canvas width
- y = 30 (0 to 100): where the lamp hangs, in % of the canvas height
- height = 20 (-1000 to 1000): how far the lamp hangs in front of the canvas, towards you, in % of the canvas height, like the z of points. For a Light Cast this is how high it hangs above the picture: low gives long shadows. Below 0 it hangs behind the canvas, for a Shade
- angle = -135 (-180 to 180): where the sun stands, in degrees: 0 is to the right, -90 is above the canvas, -135 is top left
- elevation = 35 (1 to 90): how high the sun stands, in degrees: low gives long shadows, 90 is straight above
- colour = [1,0.95,0.88] (a list of 3): the colour of the light
- intensity = 1.5 (0 to 10): how bright
- radius = 60 (1 to 400): falloff: at this distance from the lamp half of the light is left, in % of the canvas height
- softness = 0.3 (0 to 1): the size of the lamp: larger gives softer shadows, and softer the further they fall from what casts them
- shadows = "on" (one of off | on): does this lamp cast shadows?
- lamps = "4" (one of 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8): with points wired in: how many of them are a lamp, the first ones. Every lamp costs as much as a Light, and a reader takes 8 in all

## Used in (50, the recipes and the smallest first)
- recipe "A drop of liquid"
- recipe "Blocks in the light"
- recipe "Lines that flow"
- recipe "A landscape of points"
- recipe "Solid letters in 3D"
- recipe "Fireflies"
- recipe "One solid, two letters"
- example "Live Depth: a new lamp in the picture of your camera"
- example "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall"
- example "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back"
- example "Volume Pillars: a field of columns that rises and falls with a noise"
- example "Soft spray: a ball eaten by folded gyroid noise, turned with the mouse"
- and 38 more
