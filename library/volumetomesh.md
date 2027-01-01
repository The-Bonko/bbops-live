# volumetomesh: Volume to Mesh
Shelf: Points

Makes polygons of a volume: its surface in a box, with sharp edges where the volume has them (dual contouring). So what was made of distances (a Volume Combine of shapes, a Volume Noise, a Text with depth) can go on as a mesh: through Poly Extrude, a Boolean, or out as a file with Mesh Out. It looks at the volume at "detail" places each way in the box, on the video card, and makes the polygons in the background. What moves in the volume by itself is taken as a still copy, made again when a number changes.

## In
- volume (volume): the volume to make polygons of: its surface, where the distance is 0
- every slider with a number, as "p:<name>", but rough, metal

## Out
- mesh (mesh)
- volume (volume)

## Sliders (name = start value, range)
- detail = "64" (one of 48 | 64 | 96 | 128 | 160): how many places each way it looks at the volume: more follows smaller things and gives more triangles (160 looks at 4 million places)
- x = 50 (-50 to 150): the middle of the box, in % of the canvas width
- y = 50 (-50 to 150): the middle of the box, in % of the canvas height
- z = 0 (-100 to 100): the middle of the box towards you, in % of the canvas height
- width = 100 (1 to 400): how wide the box is, in % of the canvas height: what lies outside is cut off, and closed there
- height = 100 (1 to 400): how high the box is, in % of the canvas height
- depth = 100 (1 to 400): how deep the box is, in % of the canvas height
- hard = 35 (0 to 180): edges where two faces meet at more than this many degrees are hard: a sharp line in the light, kept by Smooth. Below it the light runs smoothly over the edge
- colours = "of the volume" (one of of the volume | one): "of the volume": every corner takes the colour of the volume there (a volume with no colours of its own, such as a plain Shape 3D, takes "colour"). "one": the colour below
- colour = [0.85,0.85,0.85] (a list of 3): its colour
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what it is made of: the highlight of clay, soft plastic, chrome or glass for a Shade behind the Render Mesh. "own" gives it sliders of its own
- rough = 0.4 (0.05 to 1) [takes no wire] [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull
- metal = 0 (0 to 1) [takes no wire] [only when material is own]: for "own": how much of a metal it is
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): how many triangles the result may have at most. "target" follows the target of the project: Web 65 536, Desktop 262 144, Render 1 048 576. A result with more says so
- bake = "live" (one of live | baked | auto): what its output "volume" gives (in a Model: what the Model gives). "live": the volume as it comes in, worked out again at every step of every ray. "baked": the still copy it made its polygons from, read between its places: one look-up in place of the whole chain, and its mesh from the same copy; made again in the background when a number before it changes, the one before staying meanwhile. "auto": baked where that pays, live elsewhere: when its mesh is copied by a Copy to Points or a Scatter on Surface, and on a phone (the Web level on a small device)
- lod = "full" (one of full | half | quarter | auto): how many places of the still copy the polygons are made from: "full" all of them ("detail" each way), "half" every second (a quarter of the triangles), "quarter" every fourth (a sixteenth). "auto": full, half when its mesh is copied or on a phone, a quarter when both

## Used in (5, the recipes and the smallest first)
- example "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall"
- example "A rock of distances made polygons with sharp facets, ready to save as a GLB"
- example "Figure as splats: a modelled figure drawn by a ray through every pixel, or as discs on its skin"
- example "Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles"
- example "Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along"
