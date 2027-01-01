# meshin: Mesh In
Shelf: Volume

A 3D model from outside, as a solid volume: a glTF or GLB file you choose, or an address. It is turned into a volume once, beside the picture, with its colour (that of its corners, its material or its picture). Then it is a volume like a Shape 3D: look at it with a Volume Surface and a Shade, lay a texture on it with a Map, dent it with a Volume Displace, find its edges with Surface Masks. Select it and drag the arrows in the picture to move it. It is as sharp as its cells, which follow the target (Web 128, Desktop 256, Render 384 each way): a thin part thinner than a cell falls away. A chosen file stays in this browser, as a film does. Its "mesh" gives the triangles themselves, every object of the file apart, with its colour and material: draw them sharp with a Render Mesh, and keep this volume for the shadows and mirrors of a Shade (its "world").

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (volume)
- mesh (mesh)

## Sliders (name = start value, range)
- src = "" (text): the address of a .glb or .gltf, or choose a file. A .gltf with files beside it only works from an address; a chosen .glb holds everything
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- size = 60 (1 to 400): how large the model is: its longest side, in % of the canvas height
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- grow = 0 (-200 to 200): makes the whole model thicker (above 0) or thinner, in pixels. A model of thin sheets without an inside (leaves, paper) gets a thickness this way
- rays = "volume" (one of volume | triangles): what a ray of a Shade meets of the model in a mirror, through glass and in light that bounces: "volume" walks its volume, as sharp as its cells; "triangles" meets the triangles themselves, as sharp as the model is (and the look of its Render Mesh with "rays see" on surface). The picture itself and the shadows keep the volume. "triangles" reads the model a second time, as triangles, and a "grow" is not in them
- facets = "as made" (one of as made | flat | smooth) [only when rays is triangles]: which way the triangles face where a ray meets them, as on a Render Mesh: "as made" as the file says (its corners; a file without them is flat), "flat" every triangle one face, "smooth" corners that lie on each other share one way they face, so it is round
- resolution = "target" (one of target | 64 | 128 | 192 | 256 | 384): how many cells the box of the model has each way. "target" follows the target of the project: Web 128, Desktop 256, Render 384. Twice as many is eight times the memory, and a longer wait when it is read
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- triangles = "target" (one of target | 16384 | 65536 | 262144 | 1048576): for "mesh": how many triangles of the model are kept at most. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576. A model with more says so

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"rays":"triangles"}

## Used in (3, the recipes and the smallest first)
- example "A low-poly island: turn it with the mouse, the lighthouse answers the pointer"
- example "Mesh In: a model of your own in the light"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
