# rendermesh: Render Mesh
Shelf: Points

Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file. Wire its "surface" into a Shade: then it stands in the same light as everything else (lamps, shadows, Fog, glass), and the nearest thing wins at every pixel. "out" is the plain picture with one soft lamp, to look at it without a Shade. For shadows and mirrors of the model in a Shade, wire the volume of the same Mesh In into the "world" of that Shade.

## In
- mesh (mesh): the triangles to draw: the "mesh" of a Mesh In
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front, or through the camera of the project
- every slider with a number, as "p:<name>"

## Out
- out (color)
- surface (surface)
- depth (mono) "depth"
- normal (color) "normal"
- id (mono) "id"

## Sliders (name = start value, range)
- facets = "as made" (one of as made | flat | smooth): how the light falls on the faces. "as made": as the file says (a low-poly model is mostly made with flat faces). "flat": every triangle one face, sharp edges. "smooth": corners that lie on each other share one way they face, so it is round
- cull = "none" (one of none | back): "back" leaves out the faces that turn away from the camera: a little faster, for a closed model. "none" draws both sides, for a model with open sides (a plane, a leaf)
- grid = "picture" (one of picture | fine | full | half): how fine it is drawn: "picture" goes with the pixels of the picture, two cells along each side of one, so edges are smooth; "fine" is twice as fine as the grid of the canvas
- gain = 1 (0 to 10): brightness of its colours
- emission = "file" (one of file | off): "file": what the file says gives light of itself (an emissive material, a lamp, a screen) shines in its colour, also where no lamp reaches; "off": nothing shines of itself

## Used in
- example "Render Mesh: a model drawn as triangles, lit like everything else"
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "One block modelled, mirrored over X and Z into four, its panels pushed out where a Falloff passes"
- example "A title as polygons that twists along its length, lit with sharp facets"
- example "Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles"
- example "A title with a round bevel and a tube cut through it, cooked as polygons"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
- example "A rock of distances made polygons with sharp facets, ready to save as a GLB"
- example "A low-poly island: turn it with the mouse, the lighthouse answers the pointer"
- example "A forest on the island: points on the land, a tree on every point"
- example "Walk on the island: click the lighthouse, the houses and the boat"
