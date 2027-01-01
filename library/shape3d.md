# shape3d: Shape 3D
Shelf: Volume

A solid shape in space, as a volume: a sphere, box, capsule, torus, cylinder or cup. It is a distance to its surface at every place, so nothing is stored and it is sharp at every size. Look at it with a Volume Surface and a Shade, cut it with a Volume Slice, join it with a Volume Combine, or let points collide with it (Point Collide). Select it and drag the arrows in the picture to move it, also while a simulation runs.

## In
- map (color): a texture on it (a Noise, Tiles, an Image): it lies on the shape in its own space, so it moves and turns with it, and takes the place of "color". Nothing wired: "color"
- every slider with a number, as "p:<name>", but columns, rows

## Out
- out (volume)
- mesh (mesh)

## Sliders (name = start value, range)
- shape = "sphere" (one of sphere | box | capsule | torus | cylinder | cup | cone | round cone | pyramid | octahedron | frame | link | cut sphere | superquadric | outline): which solid. A sphere is as wide as "width"; a capsule, a cylinder and a cup stand upright; a cup is open at the top, to hold a Fluid 3D; a torus (a ring, a donut) faces you, with "width" across the whole ring and "depth" as the thickness of its tube, so the hole is width minus twice depth. A superquadric goes from a ball to a box with one slider ("square"). A cone, a round cone and a pyramid stand on their base ("top" makes a cone blunt); an octahedron and a cut sphere (a dome) are as wide as "width"; a frame is only the edges of a box; a link is a link of a chain that faces you; an outline is a flat shape ("outline") blown up into a soft solid, thin where it is thin, as in Monster Mash
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- width = 40 (0 to 400): in % of the canvas height
- height = 40 (0 to 400): in % of the canvas height
- depth = 40 (0 to 400): in % of the canvas height
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- round = 0 (0 to 1): rounds the corners and edges of a box
- outline = "M 30 28 C 45 14 76 18 82 44 C 86 64 70 84 50 80 C 40 78 42 64 30 68 C 16 72 12 44 30 28 Z" (text): for an outline: the flat shape that is blown up, as SVG path data (M, C, L, Z, as Draw keeps it), places in % of the box of the shape (x from its left side, y from its top). A thin part stays thin, a wide one gets fat; "depth" is how far it swells. Draw it in the workspace of a Model, or write it
- square = 0.86 (0 to 1) [only when shape is superquadric]: for a superquadric: 0 is a ball, 1 a box, and in between a box whose faces bulge and whose edges are round all the way, as a pebble or the case of a phone
- wall = 4 (0.1 to 100): for a cup: how thick its wall and bottom are; for a frame: how thick its bars are. In % of the canvas height
- top = 0 (0 to 1) [only when shape is cone or round cone]: for a cone: how wide it is at the top, as a part of the bottom: 0 is a point, 1 as wide as below
- cut = 0.3 (-1 to 1) [only when shape is cut sphere]: for a cut sphere, a dome: where its flat bottom lies, above the middle as a part of the radius: 0 is half a sphere, towards 1 a low cap, below 0 more than half
- oval = "off" (one of off | on): for a sphere: "on" makes it as wide, high and deep as "width", "height" and "depth" (an egg, a flattened ball); "off" keeps it round, as wide as "width". In the workspace of a Model a side of its box drags one of them, and turns this on
- colour = [0.8,0.8,0.8] (a list of 3): the colour of this shape. A Volume Surface gives it in "surface" and "color", and it shows in mirrors, through glass and in bounced light
- holewall = "off" (one of off | on): when this shape cuts a hole (subtract in a Volume Combine): "on" gives the wall of the hole the colour of this shape, as a cut through a painted shell shows what is inside
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- glow = 0 (0 to 50): how much light the shape gives of itself, in its own colour: it shines in the dark, and through the "bounce" of a Shade that has it in its "world" it lights the shapes around it, with soft shadow. 1 is as bright as a white wall in full light
- mist = 0 (0 to 1): how cloudy the inside of the shape is, for a shape that is clear (glass, or "own" with "clear"): 0 is clean glass, higher is a mist in it, in the colour of the shape, that light gets lost in: a ball of smoke in glass, milk, wax, jade. Only the paths of a Render follow it (target Render, paused); live the shape is plain glass
- ownIndex = 0 (0 to 3): for a clear shape inside or around another clear shape, as water in a glass: how strongly this one bends light (water 1.33, glass 1.5, diamond 2.4). 0: the "index" of the Shade. With it a ray through the shapes knows which one it is in: it bends at every face between two of them, and takes the colour of each by how far it goes through it. Let the water reach a little into the wall of the glass, so no air is between them. It needs a Shade with "rays" on exact and "glass" on real, and a world of Shape 3D nodes joined on union
- columns = 24 (1 to 256) [takes no wire]: for "mesh": how many quads go around a sphere, a tube, a cone or a torus, or each way across every side of a box
- rows = 12 (1 to 256) [takes no wire]: for "mesh": how many quads go from top to bottom (around the tube of a torus); a box has "columns" each way, so its sides meet corner to corner

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"zero":"nothing","fieldat":"each"}

## Used in (56, the recipes and the smallest first)
- recipe "A soft 3D shape on a floor"
- recipe "Dents on one side only"
- recipe "A stone that is broken at one end"
- recipe "Hair that swings"
- recipe "A morph that wipes through"
- recipe "Sparks in smoke"
- example "Softbox: a cube with round edges in a studio that is not there"
- example "Weathering: iron letters that rust while you look"
- example "Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group"
- example "Hair that swings, and the mouse combs it"
- example "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall"
- example "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back"
- and 44 more
