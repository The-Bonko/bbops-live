# rendermesh: Render Mesh
Shelf: Points

Draws a mesh, the triangles of a Mesh In, through a Camera: sharp edges and facets, and the colour and material of every object of the file. Wire its "surface" into a Shade: then it stands in the same light as everything else (lamps, shadows, Fog, glass), and the nearest thing wins at every pixel. "out" is the plain picture with one soft lamp, to look at it without a Shade. For shadows and mirrors of the model in a Shade, wire the volume of the same Mesh In into the "world" of that Shade.

## In
- mesh (mesh): the triangles to draw: the "mesh" of a Mesh In
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front, or through the camera of the project
- every slider with a number, as "p:<name>", but wireWidth

## Out
- out (color)
- surface (surface)
- depth (mono) "depth"
- normal (color) "normal"
- albedo (color) "albedo"
- motion (vector) "flow"
- id (mono) "id"

## Sliders (name = start value, range)
- facets = "as made" (one of as made | flat | smooth): how the light falls on the faces. "as made": as the file says (a low-poly model is mostly made with flat faces). "flat": every triangle one face, sharp edges. "smooth": corners that lie on each other share one way they face, so it is round
- cull = "none" (one of none | back): "back" leaves out the faces that turn away from the camera: a little faster, for a closed model. "none" draws both sides, for a model with open sides (a plane, a leaf)
- grid = "picture" (one of picture | fine | full | half): how fine it is drawn: "picture" goes with the pixels of the picture, two cells along each side of one, so edges are smooth; "fine" is twice as fine as the grid of the canvas
- gain = 1 (0 to 10): brightness of its colours
- bake = "off" (one of auto | off): "auto": the part of the mesh chain before it that stands still is worked out once and kept, with only the triangles that are really there (a Poly Extrude on a group leaves most of its room empty), instead of again in every corner at every picture. Where a node of the chain moves, the part before that node is kept; and where the part that moves only moves its triangles without making or losing any (the distance of a Poly Extrude on a sound, a Mesh Deform), that part is worked out live for the triangles that are there alone. While you change a number of the still part the mesh is live, so the picture answers at once, and it is baked again a moment after. "off": the whole chain is worked out at every picture, as before. Not baked: a mesh with the pictures of a Mesh In, the copies of a Copy to Points, or parts that glow
- colours = "file" (one of file | groups | objects): the colours it is drawn in. "file": as the file and the nodes before it say. "groups": every group of faces (of a Mesh Group, a Poly Extrude, a Bevel Extrude) a colour of its own, faces in no group light grey, to see what is what. "objects": every object of the file a colour of its own
- wire = "off" (one of off | faces | triangles): lines on the edges, as a wireframe. "faces": the edges of the faces as they were made (a quad is one face, not two triangles), in a graph of the SOP layer; elsewhere every triangle. "triangles": every triangle. Only the nearest faces show their lines, so what is behind stays hidden
- wireWidth = 1.5 (0.25 to 12) [takes no wire] [only when wire is faces or triangles]: how wide the lines of the wireframe are, in pixels
- wireColour = [0.06,0.06,0.07] (a list of 3) [only when wire is faces or triangles]: the colour of the lines of the wireframe
- emission = "file" (one of file | off): "file": what the file says gives light of itself (an emissive material, a lamp, a screen) shines in its colour, also where no lamp reaches; "off": nothing shines of itself

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"bake":"auto"}

## Used in (10, the recipes and the smallest first)
- example "Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group"
- example "A rock of distances made polygons with sharp facets, ready to save as a GLB"
- example "A low-poly island: turn it with the mouse, the lighthouse answers the pointer"
- example "Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles"
- example "Poly Extrude: the panels of a cube rise where a Falloff passes, sharp in one light"
- example "A tree from one block: Branches grows the tubes, Copy to Points puts a leaf on every leaf point, a soft wind"
- example "Groups by name: extrude, extrude the tops, every other top again, a tower that grows where a Falloff passes"
- example "A building from one box: floors and columns by Poly Divide, windows by Poly Extrude, some of them lit"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
