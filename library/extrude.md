# extrude: Extrude
Shelf: Volume

Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume. Wire in the "distance" of a Shape, a Distance or a Mono to SDF. A Text or any other mask works too: its distance is then worked out for you (a Mono to SDF in between). So letters become solid letters. Move, turn and scale the solid in the tab Place, or select it and drag the arrows in the picture; the flat shape stays as it is.

## In
- distance (mono): the flat shape: how far each place is from its edge, in pixels, negative inside. A mask (a Text, a picture) is turned into a distance first
- every slider with a number, as "p:<name>"

## Out
- out (volume)
- mesh (mesh)

## Sliders (name = start value, range)
- depth = 20 (0 to 400): how thick, in % of the canvas height
- as = "straight" (one of straight | around): "straight" gives the flat shape a thickness. "around" turns it around the upright line through the middle of its canvas, as on a lathe: the half of the shape to the right of that line is the profile, so half a bottle becomes a bottle and a dot beside the line a ring. "depth" and "round" do nothing then
- x = 50 (-100 to 200): where the middle of the canvas of the flat shape goes, in % of the canvas width: 50 leaves it where it is
- y = 50 (-100 to 200): the same, in % of the canvas height: 50 leaves it where it is
- z = 0 (-400 to 400): where its middle lies, in % of the canvas height: above 0 is towards you
- turn = 0 (-180 to 180): around the upright axis, in degrees. It turns around the middle of the canvas of the flat shape: keep a Text in the middle and move it with "x" and "y" here
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- scale = 1 (0.01 to 20): how large the whole solid is, with its thickness and its round edges: 2 is twice as large. Much larger than 1 shows the cells of a mask: set "grid" to fine then
- round = 0 (0 to 200): rounds the edges between the front and the sides, in pixels
- grid = "half" (one of fine | full | half | quarter): for a mask: the resolution its distance is worked out at; "fine" is twice as fine as the grid of the canvas
- edge = "cells" (one of cells | smooth): for a mask: how its edge runs. "smooth" follows it between the cells, so round letters have no steps and no lines on their sides; "cells" goes from cell to cell, as older graphs do
- colour = [0.8,0.8,0.8] (a list of 3): the colour of this shape. A Volume Surface gives it in "surface" and "color", and it shows in mirrors, through glass and in bounced light
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- glow = 0 (0 to 50): how much light the shape gives of itself, in its own colour: it shines in the dark, and through the "bounce" of a Shade that has it in its "world" it lights the shapes around it, with soft shadow. 1 is as bright as a white wall in full light
- cells = "target" (one of target | 64 | 128 | 256 | 512): for "mesh": how many cells across and down the canvas the flat shape is laid on. "target" follows the target of the project: Web 64, Desktop 128, Render 256. Every cell is at most 12 triangles, so 512 needs the Render target

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"edge":"smooth","x":50,"y":50,"turn":0,"tilt":0,"roll":0,"scale":1,"fieldat":"each"}

## Used in
- recipe "Solid letters in 3D"
- recipe "A bottle from its outline"
- recipe "Sparks that light a word"
- recipe "One solid, two letters"
- example "Weathering: iron letters that rust while you look"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
- example "Glass: a glass b in front of an ink b, on lime"
- example "Fog: beams of light between letters"
- example "Inside the sphere: a Falloff in space colours lit 3D letters only where they lie inside it"
- example "A title as polygons that twists along its length, lit with sharp facets"
