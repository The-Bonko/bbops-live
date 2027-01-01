# volumesurface: Volume Surface
Shelf: Volume

Shows the surface of a volume: one ray per cell walks to it. "out" is a plain grey look at it; Wire "surface" into a Shade to light it, with the colours of the shapes. "depth", "normal" and "mask" are its parts, and what a Depth Composite needs to put it between points. Wire a Camera in to look from another side; a Shade behind it uses the same camera.

## In
- volume (volume): the volume to look at
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- every slider with a number, as "p:<name>", but scanDepth, soften

## Out
- out (color)
- depth (mono) "depth"
- normal (color) "normal"
- mask (mono) "mask"
- glow (color) "glow"
- surface (surface)
- color (color)
- layer (mono) "mask"

## Sliders (name = start value, range)
- steps = "64" (one of 32 | 64 | 128 | 256): how many steps a ray may take. Too few leaves holes along the rim of a shape and behind thin parts
- grid = "full" (one of picture | fine | full | half): how fine the surface is worked out; "picture" goes with the pixels of the picture and looks closer along every edge, for a Shade with "edges" on smooth; "fine" is twice as fine as the grid of the canvas (four times the work)
- normals = "sharp" (one of sharp | soft): how the surface finds which way it faces. "sharp" looks right at the place: best for shapes that are exact. "soft" looks a little around it: for a volume kept in cells (a Points to Volume, a Volume Cache), which otherwise shows its cells in the light
- rays = "walk" (one of walk | exact | scan): "scan" is for a volume whose value is no true distance (a steep Volume Noise, a Volume Code, a fold): the ray does not trust how far the value says it may go, it takes "steps" steps of a set length over "scan depth", short near the eye and long far off, each ray starting at another part of a step, and where it lands inside it finds the skin between two steps. No rings or holes from steps that were too long, a part thinner than a step can be missed and shows as grain: more "steps", or "dither" on settle. For the rest: how a ray finds the surface. "walk" takes steps as long as the distance to the nearest shape, up to "steps" of them. "exact" works out in one go where the ray meets a sphere, box, rounded box, capsule, cylinder or cone, and walks only the one shape it is near for the others: sharp at any distance, never a hole along a rim, and faster the more shapes there are. It works for Shape 3D nodes joined by a Volume Combine on union; any other volume is walked as before
- scanDepth = 120 (5 to 2000) [takes no wire] [only when rays is scan]: for "scan": how far in front of and behind the middle of the scene the rays look, in % of the canvas height. As small as holds the shape: the steps are spread over it
- glowWidth = 12 (0.5 to 400): for the output "glow": how far from a shape its glow reaches, in pixels
- glowAmount = 1 (0 to 20): for the output "glow": how bright it is
- dither = "off" (one of off | on | settle): "on": every ray takes its steps a little shorter, by another part in every cell, so the rings and holes that too few steps leave (along a rim, in a shape with dents, far away) become a fine grain. "settle" does the same, and a picture that stands still (the timeline is paused) loses that grain within a second: it is drawn again, and every place keeps the nearest surface that was met. While it plays, and in a Render, it is as "on". With grid "picture" that is the sharpest picture there is: fine along every edge, and without grain when it stands still
- grain = "white" (one of white | blue) [only when dither is on or settle]: the grain of "dither": "blue" spreads it evenly, so it is finer and settles in fewer pictures; "white" clumps a little, as older graphs have it
- stop = "near" (one of near | skin): where a ray that walks stops. "near": as soon as it is near enough, and how near differs per grid, so a volume whose value is much smaller than the true distance (a Volume Noise on carve, a Volume Displace) is fuller on grid full than on grid picture, and a ray that runs out of "steps" leaves a hole; older graphs have it. "skin": it goes on to the skin itself, in steps that are never shorter than half a cell, and on in longer strides when the steps run out: the same shape on every grid and at every size of the canvas, only sharper or softer, and no holes from too few steps. A new Volume Surface has it on skin
- soften = 6 (0.5 to 60) [takes no wire] [only when normals is soft]: for "soft": how far around the place it looks, in pixels: about the size of a cell of the kept volume. More is smoother and rounds small detail off

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"grid":"picture","grain":"blue","rays":"exact","stop":"skin"}

## Used in (43, the recipes and the smallest first)
- recipe "Solid letters in 3D"
- recipe "Sparks that light a word"
- recipe "One solid, two letters"
- example "Softbox: a cube with round edges in a studio that is not there"
- example "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall"
- example "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back"
- example "Volume Pillars: a field of columns that rises and falls with a noise"
- example "Soft spray: a ball eaten by folded gyroid noise, turned with the mouse"
- example "Endless: one block repeated to the horizon, each cell its own size, turn and colour"
- example "Fog: beams of light between letters"
- example "A moving dot as a sculpture of its way through time"
- example "Volume Fold: a ball and a ring folded into a crystal that slowly unfolds"
- and 31 more
