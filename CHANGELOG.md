# Changelog

## 1 January 2027

**A fast viewport**
- The Shade has a fast viewport mode: a switch Viewport / Auto / Full (Shift+Z) takes the place of Lighter while moving. Viewport draws the scene with screen AO, outlines and wire and group colours at once; Full is the finished light; Auto goes to Full when you let go.
- A Layer chooser above the picture shows position, albedo, emission, diffuse, specular and shadow on their own; a recipe Viewport Look.
- Render Mesh draws every grid in one pass and has a motion output; on WebGL2 the full light is built after the first picture.

**Meshes that bake themselves**
- Every node says whether it stands still. The still part of a mesh chain is baked by itself (bake on Render Mesh) and stays live while a number changes; a chain that only moves in shape is worked out for its real triangles alone.
- Freeze on a mesh node keeps its mesh as a file with the project (Refresh and Unfreeze, size and notices on the node).
- New nodes Poly Divide (rows and columns per face, with groups) and Branches (tubes and leaves, cooked in a worker), examples Building and Tree; the Tree's still copy went from 84 to 5.6 MB on the Web.

**The editor**
- File ▾ in the bar of the graph: projects, opening, saving, examples, sharing and versions in one place; Layouts and the keys in View.
- Examples go by their short name on screen, the title on hover; examples with comps are found in the library search, and Demos can be searched.
- Perf shows the build time per node on both backends, and orange warnings point at a wide Blur on Full and a chain that is read many times. Every node says where it is used.

**Water**
- The nine liquid examples run on pressure solve with one substep.
## 31 December 2026

**Opening the studio**
- The studio shows the picture of what it opens (an example by its address, or the first visit) before its code has loaded, and an example by its address draws live 0.5 to 1.1 s sooner on a slow computer.

**Turning and changing by hand**
- Lighter while moving (on, and a choice in the View menu): while a hand changes a number or turns a slow 3D scene, the bounced light waits and the picture is made at half size inside; the full picture comes on release. Turning a heavy scene on a small video card went from seconds a picture to about half a second.
- The view camera turns like Blender's turntable, with Invert orbit in the camera bar (kept per browser).
- Dragging the timeline on a graph with memory takes steps as long as the last picture took, so it keeps up on slow machines.

**Light**
- A Shade's bounced light is worked out every 4th step while the light changes (new Shades and Studio Look) and every step at rest, so it settles on the same picture: Coral grows about 1.5x faster.
- Glow on rays: what a mirror or glass ray meets is lit by glowing shapes. The glass ball of the Cornell Box now shows the lit room.

**Water**
- Fluid 3D has a pressure choice 'solve': the cells work out the push together, so water holds with one substep and a bowl of water comes to rest. On a slow computer the studio turns to it before it takes points away.

**The figure in a Model**
- Every tool of a mode is in sight in named groups; the figure stands straight outside Move; no flashes while painting; clay strokes are cheaper; the workspace, the work light and a held pose stay as they were when the studio rebuilds on its own.

**Speed**
- The studio remembers what it turned down for a slow device across builds, judges sooner (three slow pictures in a row), and starts a 3D scene with light gently on a slow computer.
- Node previews are only drawn when the picture changed (a paused workspace no longer keeps a weak card busy).

**Fixes**
- Many fixes from two bug hunts over the whole code, among them: Save never writes an example over the open file, a new sound file on an Audio In is heard, keys on a slider win over Screens values, Table columns reach the video card as numbers, a dropped file lands in the work it was dropped on, and a picture drawn while another was being built no longer stays on the canvas.

## 30 December 2026, evening

**New examples**
- Fireworks: sparks and bursts from the eyes, the open mouth and the fingertips, over the camera.
- Sweep: a figure waves its arms through rising smoke and a cloud of sparks and takes them along.

**Things that move push the world**
- A Transform or a Model that is dragged by hand, placed with keys or driven by a wire says how fast it moves, so Smoke 3D, Fluid 3D and points are swept along by moving walls.
- A Model from before can follow its knobs (right click: Place follows its knobs).

**The timeline**
- Dragging the timeline on a graph with memory (a simulation, light that builds up) shows the picture as it goes, the same picture as playing; a jump to a far moment is many times faster.

**The figure in a Model**
- Glow as paint: a fifth paint material that gives light in its own colour.
- The first material or glow brushed on a part builds quietly beside the picture, so the workspace stays usable.
- The workspace of a heavy model opens much sooner on WebGL2, and node previews no longer hold it up.

**Speed**
- On a first visit the studio builds again at the Web level once the hand is still, so slow machines get a smooth picture sooner.
- A limit of the browser or screen is told apart from a slow device, and quality that was turned down comes back after smooth pictures.
- Comp cards that show the same picture share it on the video card (much less memory).

**Fixes**
- About forty fixes, among them: Mesh Out saves again, Object Pick sees past Nulls and inside comps, Restart and Play Sound work in a Comp, Pose pins through 0, kept versions of two files with the same name, and builds on WebGPU that were overtaken by a newer one.

## 30 December 2026

**Games**
- New nodes for small games: Restart (an event starts the work again, kept values stay), Play Sound (a short sound on an event, with pitch variation), Measure (how much of a field is inside a box), Tilt (the lean of a phone as a Vector), and game pads and two-player keysets as keys.
- Point Hits: points that touch a shape or a mask give a count and an event, and then die, get a push or only carry a number (recipe Collect with a hit).
- Recipes for a round, a painted wall, two players, tilt, sound on a click and a camera that follows and shakes.
- New examples: Paint the wall, Catch the sparks, Dodge.

**Comps**
- A Text inside a comp is real HTML text over each instance, led by its states and its Director on a spring; `{name}` shows the value of that instance. Comps draw crisp at fine detail.
- Every Image of a comp shows a picture of its own in every instance.
- All comps to Detail fine in the comp menu, in one step that Undo takes back.
- Up to twelve drawn Text nodes in one graph.

**The figure in a Model**
- The workspace is usable at once: a work light shows the figure while the real light is built behind it.
- A material, a glow or another kind of a part is a number in the workspace, so a click builds nothing new; a sphere can be an oval.
- Rings on the gizmo (key J) turn a thing around an axis of the world, also in the workspace. Paint on a mirrored half goes where it is seen.
- No more dark dots around a posed figure, and no second surface around a raised arm.
- A pin taken away keeps the behaviours of the later pins on their own pins.

**Light, meshes and pictures**
- Rays meet the triangles of a Mesh In in mirrors, glass and bounced light, with the colour, facets, normal map, roughness and metal of the file.
- More than one Image in a graph, and repeat (tile, mirror) on the Image.
- A picture on a liquid: Fluid Surface carries an image (example Poured photo); a texture that flows with a fluid (example Marbled pour).
- Render Lines and Hair work out the shadow once per strand or lock: hair draws faster.
- A picture that reads nothing new stays as it is, and a Noise with speed and drift 0 rests: still scenes cost almost nothing.
- A triplanar Map in rays builds in a third of the time on WebGL2.

**Drive and the studio**
- Drive cumulative on Ping-pong, Loop, Steps, Wander, Random and Count hits, with stop and wrap at a number (example Tick).
- The note field shows only when a node has one (Add note in the panel menu); a short card over the head of a node, with More (F1) for its library page.
- The floating Library scrolls its views in its head, and its close button stays in reach.
- The splats phone page says why a backend could not be measured and how to switch WebGPU on.
## 29 December 2026, evening

**Scene logic**
- Scene logic is one system: a comp feels, decides, moves and holds a state, and a comp is the component. Example Chips: one Chip comp used three times as a button, hovered it springs and turns lime, picked it tells the main Director.
- States are linked by name, a Director has followers, a Comp node has state and event outputs, and a slider can be Different in this instance (right click), with ↺ to give it back.
- The page can set and find values by path, such as 'Card/Title.width'. Text follows a Director's spring.

**The figure in a Model**
- Mode 4 Paint: scene colours and a dropper, materials (matte, gloss, metal, glass, glow), brushes spot, stripe and fill (V), soft with Shift, rub out with Ctrl, the wall of a hole, and a Noise, Tiles or Image dropped on a part as its texture.
- Mode 5 Move: pins bend the figure like rubber; a click makes a pin hold. Hold R and drag a pin to record a move: it plays as a loop, with speed, reverse, offset and smooth in a list.
- Handles as in a sculpting app, loose clay takes strokes, an outline grows onto a part, auto mirror with a twin that follows, a Work Light while a hand works (L holds it), faint pickable dots on the other parts.
- A picture dropped on the workspace of a Model becomes its parts; dropped on a part it lands on its surface.
- Behaviours on the pins of a Pose: chips that make the figure breathe, wiggle, look at the mouse and follow through, built as recipes of nodes; a recording pulled out as Keys; the pins are sliders that take a wire.
- Blocks linked to My nodes: a block saved there or added from there stays linked, a change inside goes to every copy, with a lock on its head and Detach in its menu.

**Looking inside a mesh**
- Inspect a mesh wire: triangles, faces, objects, its box, its groups (a click tints their faces in the picture), the rows it carries, live or cooked.
- The point table of a Mesh to Points lists its groups by name. Groups a node makes are named in its panel.
- Panel cube numbers its faces anew; an older file is told about its old numbering, with a button.

**Light and materials**
- Rays see the Surface: a material and a Map per object in mirrors and bounces (rays see, on the Shade; on for new Shades).
- Map as normal map from a file, with bumps; relief and normal maps seen in mirrors; a roughness map in reflections.
- Map around a shape (sphere, cylinder) and repeat tile or hex.
- Light that settles: the memory of light and the Half Light rest after 512 steps in which nothing they read changed, so a still scene costs almost nothing.
- Denoise on the Output of a Render, guided by the Shade; Render converges with a new row of paths every pass.
- Anti-alias temporal on the Output (off by default); still pictures are made smooth once they rest.
- Smoke of a Volume Render cuts the beams of a Fog (example Smoke in the beams).
- Volume to Splats and Render Points blend nearest (example Figure as splats); tools/phone/splats.html measures it on a phone.

**Examples**
- The examples were reviewed: 38 merged into another (a note on each says how to get what the other showed), 3 removed, 4 recipes merged. Old addresses open what took their place.
- New: Chips, Hop (Controls, a Button with a trigger area, states on a spring, project values), Smoke in the beams, Figure as splats.
- Loose words falls again; the type panels of the Player are back on Type drum, Stretch, Loose words and Kinetic. Coral rests at 12 s.
- Posters of examples with cooked meshes show their mesh (Group tower, Baked mushrooms, Poly rock).

**Safety**
- A Content-Security-Policy on the studio, the Player, the home and the library: scripts only from this site.

## 29 December 2026

**Clay**
- A Sculpt node: a volume with strokes on it, kept as data and played in their order. Example Clay face: a face pushed into a lump of clay, stroke after stroke, and back.
- Key 2 in the workspace of a Model is Clay: a ring on the surface is the brush and a drag is a stroke. Brushes add (A), carve (X), smooth (S), inflate (I), pinch (P), flatten (F), groove (G) and drag (D); [ and ] size the brush, Shift smooths, Ctrl inverts, and a stroke can be mirrored.
- The ring lies on the clay as it is, also after a smooth, pinch, flatten or drag, so a second stroke goes over the first.
- The strip of a Model says how many strokes its Sculpt has, and a slider beside it turns them back. Each stroke is one undo.
- Only the bricks a stroke reaches are kept and worked out again; over a loop of the timeline nothing is worked out twice.
- tools/phone/sculpt.html measures the Sculpt on a phone.

**Modelling**
- Draw an outline in the workspace and it swells into a soft part, on the surface or facing the view (Ctrl cuts it in); its points can be dragged after. Shape 3D has the same outline as a solid.
- Parts click onto the faces, corners and middles of the other parts and the mirror plane while they slide, are copied or drawn, with guide lines; hold X or use the menu to switch it off.
- In the workspace of a Model everything outside it is dimmed.
- A Model can be live, baked or auto: baked, its mesh is made once and drawn as triangles. Example Baked mushrooms: two hundred copies of one Model.
- Save as GLB or OBJ on a Model (right click), at 1 cm a centimetre. My nodes keep a Model as a Model.
- A Model is in cm of its own: the same shape and file on any canvas. Convert to cm for older Models; a wire into a number inside it counts in cm too.

**Picking and snapping**
- Ctrl + click (Cmd + click on a Mac) in the picture selects the shape under the mouse; the same spot again the one behind it. The menu has Select the shape here.
- Key X is a pick mode with thin outlines of every shape; a click picks one.
- Flat shapes snap to each other's edges, corners and middles while dragged; a Shape 3D snaps to the faces, corners and middles of the other solids, with a guide across the shared plane.

**New nodes and examples**
- Flood Fill: the islands of a mask, each with a gradient and a colour of its own (example Flood stones). Transform has edges wrap and seamless (example Make it tile), Mono to SDF has a colour, Blend has normals; four recipes.
- Mesh Mirror: a mesh mirrored over X, Y and Z at once or a plane of its own, live, with weld (example Mirrored).
- Fluid 2D: a liquid in the plane that keeps its mass and runs off in thin threads (example Pour).
- Fire breath: fire from your eyes, and from your mouth when you open it (Face Tracker into a Smoke 2D).
- Fog has a mode screen, light shafts found in the picture (example Shafts), and the shadows of its beams come from a map per lamp, about three times faster with four lamps.
- The caustics of water are read from a map per lamp, faster for the same picture.

**Fixes**
- The floor shadow of the sun no longer has holes on a large floor (Group tower).
- On a phone the governor tries a smaller picture, upscaled, when a scene stays slow, and keeps it only when it helps.
- A work that cannot be built on a page of your own says so in the console and with one quiet line, and embed() rejects.
- The cooked mesh nodes load their geometry engine from bbops.live itself.
- ?backend=webgpu or webgl2 in the address of the studio chooses the backend of its canvas.
- Two library recipes have their pictures again.

## 28 December 2026, evening

**Shape handles in the picture**
- A Shape and a Box have a handle on every side and corner: a drag moves that side only, a corner two. Alt drags both sides, Shift keeps the proportions, Ctrl goes in steps of 5; a label at the cursor shows the value, and a number typed while dragging is set with Enter.
- A circle or ellipse scales by its rim, a sphere by its real outline on the screen; near equal width and height a corner snaps to a square or a circle.
- Every solid of Shape 3D has its own handles: the faces of a box, the rings of a cylinder and a torus, the top of a cone. A small dot inside a corner rounds it.
- Text and HTML have sides too: width, height and size.
- On a touch screen the grab zones are larger, the dots always show, and a bar has sticky Both sides, Keep and Steps; a second finger stops the drag.
- The floating panel keeps clear of the handles. tools/phone/handles.html opens three small works to try them on a phone.

**Shaping a Model in the picture**
- Open a Model (double click, or dive in) and the picture becomes its workspace: the nodes step back, a bar at the top has the modes 1 Shape, 2 Clay (later) and 3 Look. Sizes read in cm.
- Hover a part to see its outline, name, size and op; click selects it and its node. Drag a part and it slides over the part it sits on and keeps touching (Shift: one axis, Ctrl: snap to other parts, the mirror plane or 5 cm).
- A lime ring at the seam sets the blend: drag outward for softer, inward for harder, or type a number and Enter. The wheel over the selected part sizes it, Alt and the wheel sets its blend.
- W or G shows its arrows, R turns it by dragging, S shows its size handles. Every gesture is one step of undo.
- Draw a part: choose a ball, box or cylinder in the bar, press on the model and drag its radius; Ctrl when letting go cuts it in. Alt and drag on the selected part leaves a copy where you let go.
- Look checks the Model: loose parts, the thinnest place, size, closed, on the floor and symmetric. Two fingers on a touch screen turn the view and pinch comes nearer.
- Taking a blend up from 0 no longer rebuilds while you shape. Agents get `node tools/agent.mjs model <file>` with every part in cm.

**Calmer graphs**
- The real HTML of an HTML node shows in the studio again; only an effect that reads it hides it.
- The ground of a graph no longer adds a Colour and a Blend to the graph when it is opened, shared or saved.
- A node that is added gets a place beside the others, which stay where they are; check warns about nodes that lie over each other.
- The sliders of a Subnet can be written in a script of the graph.
- A studio opened by a share link or a file to follow builds only that work, and so shows it sooner.

**Meshes**
- Mesh Color has uv cylinder and box; Mesh Compact; every example with mesh nodes fits each target; Boolean and Bevel Extrude cook faster.
- WebGL2 keeps the uv of a cooked mesh and of a Mesh Out, so colours by uv look as on WebGPU.

**Faster on WebGL2**
- A long chain in front of a Glow or a Light Spread is worked out once.
- A chain that two or more nodes read per pixel is worked out once in a full grid in front of them (same picture). Slope and Edge Detect have a choice "kept" for the same, off by default; the studio and the agent offer it on a Slope or an Edge Detect behind a chain that is slow to build.
- A smaller picture inside, brought to the canvas with an edge-aware upscale and a sharpen (after AMD FidelityFX Super Resolution 1, MIT) or a plain stretch: off by default, ?upscale=0.67 in the address asks for it. tools/phone/upscale.html measures it on a phone.
- A wire into a slider that takes none is told.
- The sliders smooth on Goop and reach on Edge Damage now move their recipe; before they did nothing. A saved Goop whose smooth is not 8 looks different now; the examples look as they did.
- When a computer cannot keep up, a simulation first takes fewer steps a picture, and a Fluid Surface a coarser skin, before it loses points.

**Moving through a scene**
- The hand of an orbit Camera can pan: Shift and drag moves the point it turns around. On in Island and Forest island.

**The graph home**
- The focus holds while the pointer rests on a card, and the ropes of the focus run over the frost in dark ink.

## 28 December 2026, afternoon

**Fields everywhere**
- The cheap sliders of 2D nodes read a field per pixel: 88 sliders in 38 nodes (Line Pattern width, edges, line widths, fills, Falloff reach, filters, stylizers, Adjust and Combine). Sliders of a choice take a field too.
- More > Read fields per pixel: one action that turns every field of a graph into a field per pixel.
- Material sliders of Shade and Surface (gloss, rough, metal, fresnel, clear, film) and the own material of Shape 3D and Extrude read a field per place on the shape; a field that has no place on the shape gets a hint and says "on the screen" on its port.
- A mask wired by hand into a slider that does not go from 0 to 1 starts with the range of that slider.

**Shapes and meshes**
- Modelling, step one: Volume Combine has an op and a blend per input (push, avoid, emboss, groove); Volume Deform has mirror, round and shell; the Model node is a Subnet that starts as a solid of shapes, with its steps as a strip inside. Example: Model jar.
- Cooked mesh nodes: Boolean, Bevel Extrude, Revolve, Sweep and Smooth, made beside the frames; the mesh before stays drawn while the next one is made.
- Volume to Mesh and Mesh Out (GLB and OBJ, with named groups as parts); named groups and Mesh Group by direction, box, sphere or index; Mesh to Points, Volume to Points and Copy to Points for points. Examples: Poly rock, Pattern on pattern, Group tower, Loud title.
- A mesh node that makes more triangles than the target has room for says so.
- Fields per place on the mesh nodes: Falloff of a volume, insets and twists per face.

**Moving through a scene**
- The Island navigates again: in the studio picture Alt and drag, the wheel or a pinch move a view camera of its own (Back to Camera, Set Camera here, or a lock to move the Camera node itself); two fingers sideways turn.

**Calmer editor**
- One rule for popups: node parameters and the keys panel close on a click beside them, also on a click in the picture; a node that feels a click keeps its parameters open.
- A click on the empty graph over the picture reaches the work only when the work feels clicks; a drag still pans.
- Far away, the sliders from outside are one readable line of names over the node they set.
- Every node can carry one sentence of what it does and why, in the studio and the panel.
- An emptied canvas is untitled, until Ctrl Z brings the nodes and the name back.
- A Drive on the clock alone is read once a second; numbers of Drives and node pictures are read without waiting for the video card; an example comes in pieces.

**Code in the graph**
- Kernel, Point Code and Volume Code take ordinary code: types and points are filled in, reserved names renamed, and a wrong name is said with its line. A Kernel also takes Shadertoy GLSL.
- Code sliders keep their place by name.

**Examples and recipes**
- Worn type redone: chipped rims, dust that drifts unevenly. Gyroid coral with a soft shadow on the web and a straight horizon; soft shadows on the web in ten more examples.
- Rain on Glass with sharper drops; recipes Hologram and Pond beside Holo and Water Surface; Hologram builds in seconds under WebGL2.

**The graph home**
- Cards come in one after the other, a little past their size and back, and move between pictures with the mouse instead of hopping; ropes to their cards; frost over everything but the card in focus.
- Its poster is a picture of the live page.

## 28 December 2026

- Safer shared rooms.

**A new line**
- bbops live in one line: Node-based live visuals. Runs in your browser. Ships to web, screens and desktop.

**A first picture at once**
- Every example and the graph home have a small poster, shown the moment the page opens, until the live picture takes over; the canvas fades in over 0.15 s.
- The studio builds only the graph it shows, keeps a still of its own canvas and shows it when it opens that canvas again.
- The studio comes as one file, as the runtime already did, so it loads in fewer requests and works offline from the same file.
- On WebGL2 without parallel shader builds the page paints before the video card waits, and the programs of the first picture go to the driver first.
- tools/phone/first.html measures how soon a phone shows a picture.

**Light**
- Bounced light is remembered in world space, so a turn of the camera keeps it instead of starting it again; a change of a lamp or a shape no longer goes dark first.
- Bounce filter: bounced light is smoothed along the edges of the picture with its grain carried through the passes (Light Grain now also for bounced light). A new Shade has it on.
- Glow lamps asked: bounced light asks a glowing sphere or box directly, so small glowing shapes light their room with less grain. On for a new Shade.

**Polygons**
- The first step of a polygon layer: Shape 3D and Extrude give a mesh too, and Mesh Transform, Mesh Merge, Subdivide, Poly Extrude, Mesh Deform, Mesh Group and Mesh Color work on it. Examples: Panel cube and Twisted title.
- Render Mesh keeps the sea near the camera (depth straight behind the eye).

**Recipes of blocks**
- Edge Damage: chips out of the edges of a volume, made of blocks you can open (Volume Measure on edges, Math, Remap, Volume Noise, Volume Combine). The example Chipped uses it.
- Rain on Glass: drops that are born, run and merge on a window, each a small lens, with the new blocks Peaks to Points, Absorb and Fuse. Example: Rain on Glass, a heron behind the glass.
- Plexus as a recipe with four sliders outside and four presets.
- Five recipes show five sliders outside and keep the rest on a tab.

**Patterns**
- Height Blend on Blend, edges and cavities of a flat height on Height to Normal, Levels with `ends: auto`.
- Stripes, waves, weave and Tile Pattern can follow a flow. Example: Cobbles.
- The search finds nodes by their names in Substance Designer, TouchDesigner and Houdini.

**A calmer editor**
- Pan, zoom and drags draw only what moved; the wire dots are a CSS animation; the page sends its library to the studio once.
- A click on the picture closes the Tab palette, a right-click menu or a menu of the bar, and does nothing else.
- Gizmos keep their place while the clock runs; no white box at the top left while the studio loads.
- A new node of a picture goes into an Output that gets nothing.

**Faster**
- A Render Sheet that reads a long chain of points works it out once a step into grids: Plexus builds in about a second instead of 17 on Direct3D.
- The swarm on WebGL2 in fewer passes; page lines at most 2 px a CSS pixel on a phone; Peaks to Points runs on WebGL2.
## 27 December 2026, evening

**Geometry and light**
- Mesh shadows of every lamp: each lamp of a Light throws sharp shadows of the triangles from one shared map (a cube per lamp, the sun as before), with room only for the lamps there are.
- Glow Lamps: the parts of a model that glow of themselves become lamps of a Light, so they light what stands around them. It loads its model by itself. Example: Island at dusk, where the lamp of the lighthouse lights the island and the trees.
- Island walk now lights every lamp with sharp shadows.
- The Shade below Render is faster: probes on a grid of half the size, and the soft shadow of the whole lamp at half size, mixed up by surface.
- Library pictures for Render Mesh, Copy to Points and Scatter on Surface.

**Steadier in the browser**
- A video card context that is lost while the page is out of sight starts again as it was; one lost in the first minute starts again lower (half the pixels, the Web level, half the simulation). A WebGL2 reading gives up after 5 s instead of freezing the page.
- On WebGL2 the readings of one turn share one buffer and one wait for the video card.
- The Back of the browser after the start screen brings the canvas back, and the start screen says Back to the canvas when one is kept.

**For makers**
- tools/phone/homes.html measures the parts of the graph home with a second button, says what the governor turned down, leaves out the time the page was hidden (and says so), and says what a freeze leaves behind.
## 27 December 2026

**Geometry**
- Geometry gets a wire of its own (mesh). Mesh In keeps the objects of a glTF, and Render Mesh draws their triangles into the one Shade, with the whole glTF material: normal maps, emissive parts that shine of themselves, and sharp shadows of the triangles. Example: Mesh drawn.
- Scatter on Surface puts points on a mesh, as many on each part as it is large; Copy to Points puts a mesh on every point. Example: Forest island.
- Object Pick finds an object by name and feels every copy of a Copy to Points by itself; it says where its object stands and whether a click turned it on. The Camera has a hand: orbit, fly and walk. Example: Island walk, a low-poly island to walk on, with five objects to click, a forest, Fog and the lamp of the lighthouse.

**Nodes and examples**
- Falloff in space (sphere, box, wipe) with a size and reach to drag; points and volumes hand over their place, and a Shade hands over the place of its surfaces. Sliders such as blur radius, warp amount and glow take a field per pixel. Examples: Inside the sphere, Per pixel.
- Links re-link live, fade by length and make triangles. Example: Plexus.
- Point Insert puts a new point where a piece of a line grows too long; Point Insert and Point Smooth work on closed rings, Point Neighbours on a chain. Recipe: Differential growth.
- Events: the event label on value ports, the node Event (any, once, gate, every, delay), the States view of a Director, memory marks, stop here. Event Out is heard by a Page In of the same name across the project, also in and out of comps.
- Volume Noise: worley and simplex spread over -1 to 1, no noise outside the shape it fills, worley faster.
- Draw: smooth, corner and sharp points, go on from either end of an open line, join two lines by their ends.

**Studio**
- One right-click menu everywhere: node, selection, wire, port, frame, note, canvas, timeline, Motion channels, library entries and parameters (key, Drive, copy and paste, value per screen).
- Wire offers ranked and shown after a short rest; the canvas dims over a mask input.
- The top bar is quieter: Style, Renders, Library, Share, Versions and Files are in More, and whatever sits in a menu is found by its name in the Tab search. Film is now called Render.
- Perf lists the measured passes, each with its node and its part.
- Zoomed out, the display and bypass flags stay as strips on the edge of a card.

**Speed**
- On a slow laptop the studio simulates less of Smoke 3D, Cloth, fluids and Points Begin, remembered per demo, and shows a still picture only below 16 frames a second.
- Faster builds on WebGL2 (Chipped in 10 s instead of 29), and lighter work per step in Pressure 2D, Distance, Wet Paint and Render Type.

**For agents and makers**
- Lean pages for agents: several nodes at once in short.
- tools/phone/all.html, a page to measure examples on a phone, is on the site now.

## 26 December 2026, evening

**Home**
- The graph home as a living system: everything is in it, a budget of cards keeps any card from lying over another, and both homes open on one landing. Search makes suggestions and knows other names for things.
- View (fit, zoom at the pointer, pan) and Link Focus (the picked point and what it is linked to). The graph home fits every screen shape and lights up along its wires in the colours of the families. Example: Link map.
- On a phone a card that moved less than half a pixel keeps its place, so the page spends far less time on the style of its cards.
- Paint box and Swatches are on the home, with pictures.

**Nodes and examples**
- Text: a card of your own HTML and CSS. Render Type gives its level and the numbers of a point to the card as CSS variables. Example: Own cards.
- Volume Surface: out of steps on `close`, `settle` on the grid picture, and stop on the skin, so a shape looks the same on every grid. Volume Noise: `worley` and `ridged`, `whole`, and a tight step limit that tells the Shade how far its skin is, so steep volumes get a whole shadow. Example: Froth.
- Two demos of today's blocks: Paint box (pigments that mix, cover, material) and Swatches (heat, grab, glide, order).
- A graph has room for 1952 slider places, where it had 832 (WebGL2 uses a uniform block when plain uniforms do not fit).

**Studio and Player**
- The file bar at the top left is one line, with the project name under it.
- A value per screen is set with a right click on a parameter row.
- The Player on a phone: the panel is a pill that opens as a light sheet at the bottom.

**For agents and makers**
- `check` finds a reserved word of WGSL or GLSL given to a value in a kernel.
- Motion as craft: the start page gives a score, and `look` says whether a work comes in and moves on its own.
- tools/phone/camera.html plays the paint demos both ways: reading while the model looks, and one at a time.

## 26 December 2026

**Working together**
- Share a work by link: the whole project is packed into the link after `#live=`, and nothing goes to a server.
- Live room: others watch along with one pilot. What the studios send is encrypted in the browser; the relay only passes it on.

**Projects and destination**
- A project is a folder with a picture and versions, and the Projects window shows them.
- Choose where a work goes: Web, Screen or Film (Alt+1, 2, 3), with what it costs in the bar. The amber clock pins a node full.

**Fluids that mix**
- Fluid 3D mixes colours (`colors: mix`), also as paint: pigments that mix like real paint, in six bands of the spectrum, with `cover` for how strongly a paint covers.
- A material per point: a number mixes along in Fluid 3D, Fluid Surface gives it as a picture, and a Surface lays its look by a mask. Example: Half and half.

**Smoke**
- Smoke 3D: pressure `pyramid`, a solver over every size of the grid at once; large grids settle about twice as fast.
- Volume Render: scattering `octaves`, light that bounced two to four times inside smoke and cloud.

**Home**
- The graph home arrives: orders take over along the wires, the register warms up and cools down, Pointer and Point Grab see through the view (zoom and stretch), a card you throw glides on, and Render Type has life (breathe, lean, give, lift).

**For agents and makers**
- Starting a graph writes the newest settings; a new recipe: a soft 3D shape on a floor.
- How things feel, as recipes: grab and throw, rest that wakes on a touch, order that takes over, and words that breathe and lean. Example: Loose words.
- Recipes use the nodes of the library again, and agents find them by the words that were asked.

**Steadier**
- The studio no longer breaks when a new graph comes in while a picture is still being read on WebGPU.
- Many exact shapes together are hit, coloured and given their material in one loop, so a Render with three or more shapes builds faster.

## 25 December 2026, evening

**Home**
- The register comes up along its wires: a new transition from the home into the graph.
- The graph home is closer to the code home, steadier on a phone, and gives its video card back when you leave the page.
- Pop is in the graph home, with its menu picture.

**Nodes**
- Fluid Surface draws an outline without steps, and `close` leaves the gap between two loose drops open. Pop is set right.
- Point Place, and starts that are kept.
- Transform can stretch.
- Text can colour its parts.

**On a phone**
- The hand trackers read the next picture back while the model is still looking, so they keep up better.
- The camera page says how long reading the picture takes.

**For agents and makers**
- Mistakes name their way out, the help is right, and two sliders that take no wire say so.
- New recipes: letters that grow near the mouse, and points that gather round the mouse.

## 25 December 2026, later

**Shadows**
- The soft shadow on the Web level now uses the whole lamp, as on desktop: no more lace-like lines under a sponge or a swarm. Choosing the fast one-ray shadow gives a warning.
- A Shape 3D of size 0 is nothing, so it no longer leaves a spot.
- Floor Shadow: a recipe for points that cast a shadow on the floor. Example: Floor Shadow.

**On a phone**
- WebGPU asks for any adapter when the fast one is not given, so more phones get WebGPU.
- The phone page for the homes counts the hitches in the first two seconds and takes `?backend`.
- The vectors page has its missing script and says when a script could not load.

## 25 December 2026, afternoon

**Exact light**
- Shape 3D is hit exactly instead of stepped towards, and shapes can be lamps and have a material of their own in the paths of a Render. Examples: Exact shapes, Cornell Box.
- Shapes inside shapes: glass in glass, with a mist inside the glass. Example: Flask.
- Point Spheres: every point an exact ball. Example: Marbles.
- A softbox as the backdrop of a Shade, and a superquadric Shape 3D. Example: Softbox.
- Volume Repeat goes on without end and varies its place. Example: Endless.
- Depth of Field can focus on the centre.

**Particles and volumes**
- Point Force pulls to a volume, and the new node Strange Attractor. Example: Swarm.
- Volume Noise billows and carves. Example: Soft spray, turned with the pointer.

**Curves**
- Feather on Rasterize, learnt from Rive: soft edges for each shape. Example: Feather.

**Speed**
- Results that stand still are kept instead of drawn again.
- Samples and motion blur share their pictures in a render; Pillars walk further; a blue grain for dither.

**For the maker**
- Export for web: one file with only the nodes of the work, or with all nodes as a choice.
- Draw with a pen (example: Drawn line), Compare with an A/B wipe and the colour under the mouse.
- OSC In and OSC Out.
- A wall of formats, a value per screen, and a third screen on Layout: the tablet.

**Library**
- Ten nodes became a choice of another node (Follow, Point Switch, Shuffle, Curve Transform, Cell Stagger, Hold Shape, Compare, Levels, Mix, Wander). Old graphs still draw what they drew.
- Shuffle puts the channels of a wire in another order. Example: Shuffle.

**Home**
- A node grows on click, calmer paint colours, and a little parallax behind the home when you zoom or pan.

## 25 December 2026

**Light and glass**
- Shapes can glow: a shape with `glow` gives light in its own colour and lights what is near it. Example: Lanterns.
- Glass splits light into a rainbow with `dispersion` on the Shade, in its edges and in its caustics. Example: Gem.
- Volume Render starts with a settled dither, so a still picture is clean sooner.

**New shapes from shader techniques**
- Volume Noise, Volume Fold and Volume Pillars, Hatch, sky light, kaleidoscope and eight new shapes. Examples: Gyroid coral, Hatched coral, Fold crystal, Pillars.

**HTML and type**
- The HTML node: your own HTML and CSS as real, sharp HTML, with a mask, a picture and fonts in its look. Examples: Info panel, Melting poster.
- The words and links of HTML nodes are baked into a published page, so search engines read them.
- Eight new type works on a cylinder and in space: Type drum, coil, bands, field, cascade, fall, rays and burst.

**Time**
- Slit Strip and Time Volume as a shell: the edges of the picture through time on its sides, rings of up to 128 moments. Examples: Time cube, Slit strip.

**Cloth and paint**
- A seam where cloth lies over itself, and a hand that holds cloth firmly in the middle and loosely around it.
- Paint over yourself and Paint yourself in: painting in front of the camera.

**On a phone**
- Trackers look at 320 pixels, for one hand, 15 times a second, with points that glide in between.
- On the graph home, cards no longer lie on each other, names stay on the screen, and Text cards have an edge and a shadow.
- On the home with colour on, one finger paints and two fingers move and zoom.

**Finding things**
- Search reads the names of other tools better (Copy to Points, Displace TOP), and agent tools say what was meant when a slider is not there.

## 24 December 2026

**On a phone**
- The home as a graph shows its cards on a phone (they were more than a phone draws as HTML).
- The home on a phone has one lime dot instead of the bar: a tap orders it the next way, holding it opens a ring of instruments.
- Notes on the home are quiet words with a soft halo instead of a dark box.
- A phone's dark mode leaves the site alone: the light pages ask to stay light.
- A phone starts at 1.5 pixels per CSS pixel on the Web level, for a smoother picture.
- The offline worker looks after the studio only, so the homes no longer wait for it.

**Speed and light**
- Fewer kernels to build, and only the changed ones are built again after a change; a governor that steps down faster when a picture is far too slow.
- Half Light for a Shade with more surfaces on the Web level; a still picture grows sharper shadows over the whole lamp.
- A coral with a plastic letter builds in 27 s on WebGL2 again instead of 89 s.

**Studio**
- Failures that said nothing now say so: a wire that does nothing, a slider that takes no wire.
- The top bar wraps where a wide panel leaves less room.

## 23 December 2026, evening

**New nodes**
- Cache In: a simulation made elsewhere, as a .bbcache file, played back as points on the fixed step; example galaxies, with a converter from .ply and .npy.
- Body Tracker: joints as points and a person as a mask, with recipes for a skeleton of light and standing in front of the words.
- Water Surface (example ripples), Edge Flow, Trace (outlines of a picture as curves), Cues (lyrics and captions from LRC, SRT or WebVTT in a Table), Light Gather (the glow of many points), Point Neighbours (flocks, particle life, something that spreads), Point Cells, Merge Points, Canvas and Idle Pointer.
- Film Finish, Pixel Sort and Pixel Stretch for film, tape and screen looks.
- Page: what a graph that is a web page tells search engines and shared links.

**Light and shapes**
- Around light: the panorama of a Shade as a lamp, also in Render; points in a Light are lamps of their own; Light Cast glows.
- A shape that moves takes its light with it; metal mirrors its surroundings.
- Extrude turns a shape on a lathe; Volume Displace, Volume Damage and morph take a mask; polar tiles.
- Many new recipes: Fireflies, Sparks in smoke, Flock, Particle life, Dry mud, Datamosh, Words that glitch apart and more.

**Studio and site**
- The palette suggests the next node, counted over the examples, with a row of your own nodes.
- Kernel and Point Code inputs can have names.
- A governor that also helps laptops, fewer kernels, and lighter light on the Web level.
- Marbling: a drag only combs, a drop falls at a click.
- The home on a phone: lighter rain, light colours only, a way back from the demos and nine more demos.
- Share pictures and better tags for search engines, a favicon and a 404 page; the home as a graph as a test page at bbops.live/home/graph/.

## 23 December 2026

**Sharper and faster**
- Edges one pixel of the screen wide: Shape, Box, Text, Render Points and Render Lines draw on the pixels of the screen, and older examples are drawn at every pixel too. Graphs made before keep their look.
- Kept grids can be read smooth (Cache, Trail and Time Filter take "between: smooth"), a new node Sharp Edge, and a quiet note in the panel when a Trail or Cache softens sharp letters.
- The runtime loads as one file: the first picture of an example comes about a third sooner on a phone.
- When a piece is too heavy, it first draws with fewer pixels before it drops particles; a poster stands in place of the canvas until the first picture.

**Home**
- Step inside a demo: grab the lamp or the glass in some examples, and a Lens that shows under the pointer what a picture is made of.
- Backgrounds: a new one, Silk, calmer Patterns and blocks in one palette, and every background grows on from the picture before it.
- A first version of the home as a graph at bbops.live/?graph, with search and families as islands.
- On a phone the studio says to open it on a computer, and the Player has demos, camera demos and a clip to share.

**Nodes and examples**
- Drag: a number you move by hand, with weight and a throw that glides on.
- Soft bodies: jelly on Fluid 3D and balloon letters that stack; examples Squeeze, Pudding and Heap.
- Drop Shadow and Lens as recipes, letters cut into pieces, colour that is chosen per point instead of mixed.
- Sizes in % of the canvas on more nodes, so a piece looks the same in portrait; exp, log, tan and atan in expressions.
- Gaussian splats with colour by the viewing angle (example splatglaze); six demos rebuilt from plain nodes instead of code.
- Shatter waits until every piece has fallen; a click while the kernels build now counts.
- Marbling as blocks: Ink Drop, Ink Comb and Color Regions, and an example marbling.

## 22 December 2026, later

- Home: thirty examples from the start, and opening one brings two or three that are like it (the same nodes).
- Home: a picked family lies in a calm grid without overlaps, its cards show more, on ruled paper; an open example has a notepad beside it with what it is, what it is made of and what to try.
- Home: an open example shows a sharp picture, and the family slider carries a small label with the family and how many nodes it has.
- Home backgrounds: no zoom on a change, off keeps the picture, straight blocks with a thin line, thicker ink, a brush on the Colour button.
- Kernel: smooth edges where the code cuts hard; Render Type read by a Trail draws the letters also on their way (kinetic type).

## 22 December 2026

The first publish since the early preview of 21 December. Around 500 commits, in short:

**New on the site**
- A home at bbops.live: every node and every example as one living register, with backgrounds you can change and a "Get updates" link.
- The library at bbops.live/library/: every node, recipe and example explained, with its graph, notes and a link to open it in the studio.
- The Player (studio/player.html) for a piece on a screen of its own, and the studio and Player install as apps and work offline.
- Anonymous visit counts with GoatCounter, no cookies.

**Studio**
- Floating panels, a pin on the panel, quieter cables, a Context panel (Inspect, point table, Probe, Compare), Motion as channels, takes recorded as WebM, a small edit table for clips, music and social formats, and projects saved in the browser with versions and recovery.
- Collect & Package to a .live.zip, pen pressure and tilt, MIDI In with learn, a fixed canvas size that looks the same at every format.
- Moving the camera by hand, arrows in 3D for shapes and lights, the pointer in the studio itself.

**Nodes and examples**
- Volumes as blocks: grow, trail, advect, blur, measure, distance and code on 3D volumes; Volume Displace, Deform and Damage; Surface space and Surface Masks; Mesh In for glTF.
- Light: path tracing in Render, caustics through glass, fog with lit air and gobos, one linear light across all renderers, motion blur.
- Points and dynamics: 2D dynamics, cloth and balloons, hair and strands, Circle Packing, Shape Cloner, a neighbour grid, directing motion (Point Delay, Phases, Point Measure).
- Paint and type: Brush, Wet Paint, Growth, Living Paint, text from data, text in rings, stylizers (ASCII, Halftone, Dither, Contour Lines), patterns per cell, vector charts and Lottie In.
- Sound: microphone and page sound, Spectrum, Onset, Notes, Drive on sound.
- Tracking on video, Gaussian splats, Wet Glass, Goop, and about a hundred examples, each with notes in its graph.

**Under the hood**
- Much faster builds on WebGL2, limits for phones, a sim cache in the browser and on disk, renders beyond realtime in bands.
