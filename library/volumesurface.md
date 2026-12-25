# volumesurface: Volume Surface
Shelf: Volume

Shows the surface of a volume: one ray per cell walks to it. "out" is a plain grey look at it; Wire "surface" into a Shade to light it, with the colours of the shapes. "depth", "normal" and "mask" are its parts, and what a Depth Composite needs to put it between points. Wire a Camera in to look from another side; a Shade behind it uses the same camera.

## In
- volume (volume): the volume to look at
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- every slider with a number, as "p:<name>"

## Out
- out (color)
- depth (mono) "depth"
- normal (color) "normal"
- mask (mono) "mask"
- surface (surface)
- color (color)
- layer (mono) "mask"

## Sliders (name = start value, range)
- steps = "64" (one of 32 | 64 | 128 | 256): how many steps a ray may take. Too few leaves holes along the rim of a shape and behind thin parts
- grid = "full" (one of picture | fine | full | half): how fine the surface is worked out; "picture" goes with the pixels of the picture and looks closer along every edge, for a Shade with "edges" on smooth; "fine" is twice as fine as the grid of the canvas (four times the work)
- normals = "sharp" (one of sharp | soft): how the surface finds which way it faces. "sharp" looks right at the place: best for shapes that are exact. "soft" looks a little around it: for a volume kept in cells (a Points to Volume, a Volume Cache), which otherwise shows its cells in the light
- dither = "off" (one of off | on | settle): "on": every ray takes its steps a little shorter, by another part in every cell, so the rings and holes that too few steps leave (along a rim, in a shape with dents, far away) become a fine grain. "settle" does the same, and a picture that stands still (the timeline is paused) loses that grain within a second: it is drawn again, and every place keeps the nearest surface that was met. While it plays, and in a Render, it is as "on". On grid "picture" settle is as "on"
- soften = 6 (0.5 to 60) [only when normals is soft]: for "soft": how far around the place it looks, in pixels: about the size of a cell of the kept volume. More is smoother and rounds small detail off

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"grid":"picture"}

## Used in
- recipe "Solid letters in 3D"
- recipe "Sparks that light a word"
- recipe "One solid, two letters"
- example "Rays: a gold ring in a photo studio"
- example "Displace: a ball becomes a rock, in three steps"
- example "Mesh In: a model of your own in the light"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
- example "Glass: a glass b in front of an ink b, on lime"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Water: clear water that splashes into a blue dish, with the light it bends"
