# shade: Shade
Shelf: Light

Lights what has depth. Wire the "surface" of a Render Points or a Fluid Surface into it, and more of them into the inputs that appear: one light for all of them, and the nearest covers the rest. Use the same Camera for all. Or wire the out, depth and normal of a Render Points into source, depth and normal. Lamps stand in space: a Light has a place and a z. Without a Light it uses a light of its own, which stays with the viewer. Wire a volume into "world" for real shadows, reflections and refraction of it. Raise "clear" to look through a surface, bent as by glass, at the surfaces behind it and the picture in "behind". One layer is see-through: a see-through surface behind another one is drawn closed.

## In
- source (color): the colours of the surface. Nothing wired: light grey where there is a surface
- surface (surface): a surface with all that belongs to it: the "surface" of a Render Points, a Fluid Surface or a Surface. One without a Surface node takes the "Default material" of this node
- surface2 (surface): one more surface in the same light; the nearest covers the others
- surface3 (surface): one more surface in the same light; the nearest covers the others
- surface4 (surface): one more surface in the same light; the nearest covers the others
- depth (mono): how far the surface is from the camera, in pixels: the depth of a Render Points. Nothing wired: the surface lies in the canvas
- normal (color): where the surface faces: the normal of a Render Points. Nothing wired: it is worked out from the depth
- behind (color): what lies behind the surface, for "clear" and "refraction"
- around (color): a panorama of what is all around, to mirror: its width is once around, its middle row the horizon. It takes the place of the colour "environment" in the mirror at the rim ("fresnel") and in "reflections". Show the same panorama behind the surface with a Panorama node. A Studio Light is brighter than white: with "tone" off its highlights clip, so use film or true
- world (volume): solid shapes for rays to hit: a Shape 3D, an Extrude, a Volume Combine. With a wire here they cast shadows on every surface, can be mirrored in it (see "reflections") and are seen bent through a clear one
- glow (volume): the light of many points, gathered in space: a Light Gather. It lights every surface beside the lamps, without shadows
- smoke (volume): smoke between the lamps and the surface: a Smoke 3D, or a Cloud with a Cache behind it. It casts its shadow on every surface (see "smokeDensity")
- thickness (mono): how much there is to look through, in pixels: the thickness of a Render Points. What is behind then takes on more of the colour, and bends more, where it is thicker (see "reach")
- roughMap (mono): how rough it is at every place, from 0 to 1; it takes the place of "rough"
- clearMap (mono): how see-through it is at every place, from 0 to 1; it takes the place of "clear"
- reliefMap (mono): a height at every place, white is high: scratches, pores, the grain of stone. It bends the light on top of the shape of the surface; see "relief". Put a Map in front of it to keep it on the shape
- camera (camera): the Camera the depth was made with. Nothing wired: the one the Render Points in front of this node looks through
- light (light): a Light, or a row of Lights. Nothing wired: the default light of this node
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>", but softbox, softboxSize, glassCaustics

## Out
- out (color)
- depth (mono) "depth"

## Sliders (name = start value, range)
- diffuse = 1 (0 to 4): how much light of the lamps the surface scatters
- gloss = 0.5 (0 to 5): how strong the shine of the lamps is. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- rough = 0.35 (0.05 to 1): low is a small sharp shine, high a wide dull one. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- metal = 0 (0 to 1): how much of a metal it is: 1 is gold, copper or steel, in the colour of the surface. A metal has no colour of its own but mirrors what is around it in that colour, so give it something to mirror: a picture in "around" of the Shade, or shapes in its "world". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- film = 0 (0 to 1): a thin film on the surface, as on a soap bubble or a pearl: its colours turn through the rainbow with the angle you look at it. 0 is none. It shows best on something round with a little "gloss". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- relief = 30 (-1000 to 1000): how high the white of "reliefMap" stands above the surface, in pixels; below 0 it goes in. Only the light changes: the outline and the shadows stay those of the shape
- environment = [0.55,0.7,1] (a list of 3): the colour of what is all around
- backdrop = "colour" (one of colour | softbox): what a shiny surface mirrors where no shape is in the way. "colour": the one colour "environment". "softbox": a photo studio that is not there: a round soft light straight above, walls in "environment" that get darker downwards, and a dark floor. It is no lamp and costs next to nothing: it only shows in reflections, as the long highlight on a car or a bottle. A panorama in "around" takes its place
- softbox = 3 (0 to 30) [takes no wire] [only when backdrop is softbox]: for "softbox": how bright the soft light above is
- softboxSize = 0.45 (0 to 1) [takes no wire] [only when backdrop is softbox]: for "softbox": how large the soft light above is: 0 a small lamp, 1 most of the ceiling
- ambient = 0.2 (0 to 3): soft light from all around, so the dark side is not black
- ground = [0.36,0.3,0.27] (a list of 3) [only when ambientFrom is sky]: for "ambient from" on sky: the colour of the light from below, as it comes off a floor
- fresnel = 0.5 (0 to 3): how strongly the surface mirrors what is around it where it turns away from you, at its rim. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- ambientFrom = "colour" (one of colour | around | sky): where the soft light from all around comes from. "sky": "environment" from above and "ground" from below, as a sky over a floor, without a panorama. "colour": the one colour "environment", the same on every side. "around": the panorama in "around" is a lamp too, so a surface gets the light of the half of it that it faces: bright under a soft box, in the colour of a strip beside it, darker towards a dark floor. "ambient" is still how much, and "occlusion" what the shapes keep out of it. It needs a picture in "around"
- clear = 0 (0 to 1): how much you see through the surface, in the colour of the surface, of the picture in "behind" and of the surfaces behind it; without a wire into "surface" it needs one into "behind". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- refraction = 40 (-500 to 500): how far the surface bends what is behind it, in pixels
- glass = "simple" (one of simple | real): how a clear surface lets light through. "real": what it mirrors is no longer seen through it, more so towards its rim, and a shape that is also in "world" gets deeper in colour where it is thicker (see "reach"). "simple" lays the mirror on top and gives every thickness the same colour, as older graphs do
- reach = 80 (1 to 5000): with a thickness, or "glass" on real: how thick it is, in pixels, where what is behind it has the colour of the surface; thinner is clearer, thicker is darker
- haze = 0 (0 to 200): how blurry what is behind a surface gets where it is thick, in pixels: frosted glass. 0 is clear. It blurs the other surfaces and the picture in "behind"
- shadows = 1 (0 to 1): how dark the shadows are that the world casts. How soft they are is the "softness" of the Light, and a Light can be set to cast none
- worldRays = "walk" (one of walk | exact): how the ray off a mirror and the ray through glass find what they meet. "walk" steps along the distance to the nearest shape. "exact" works out where the ray meets a shape, for a world of Shape 3D nodes and Point Spheres joined on union (as "rays" of a Volume Surface): sharp reflections at any distance, and many shapes cost less. In any other world it is "walk"
- rayLook = "shade" (one of shade | surface): what the ray off a mirror and the ray through glass show of a shape they meet. "surface": the look of the Surface of that shape in this Shade, with its colours and textures from a Map, so a marble ball in a chrome one is marble there too, and a matt one is matt. "shade": its colour in the volume, in the look of this Shade, as older graphs do. A shape counts as the shape of a surface when that surface is a Volume Surface of a part of "world"
- shadowRays = "walk" (one of walk | scan | exact): "exact", in a world of Shape 3D and Point Spheres nodes joined on union: four rays to the lamp that are each asked once where they meet a shape, hard and true to the shape; the edge of a wide lamp is fine grain instead of a smooth fade. It costs about what the walk does. how a ray to a lamp goes through the world. "walk" steps as far as the distance to the nearest shape says. "scan" is for a world whose distance says more than is true (a steep Volume Noise with "push", a fold, a Volume Code): a step is never longer than a set length that grows along the ray, another part of it in every pixel, so the rings such a world leaves in its shadows become fine grain. It takes more steps for the same reach, so a shadow from very far off can go missing at the Web target
- secondary = "exact" (one of exact | cached): what the rays after the first one walk through: the bounce light, the shadows and the probes. "exact": the whole world, at every step. "cached": the world kept in a box of cells (a box twice the canvas each way, 128 cells at the Web target, 192 at Desktop), worked out once per picture: a heavy world (a Volume Damage, Displace, Deform or Repeat) costs a third or less, with shadows a little softer where they touch. The surface you see stays exact, and so does a Shape 3D joined on union (a floor); a heavy shape further away than the box casts no shadow. A Render walks the exact world
- softShadows = "one ray" (one of one ray | whole lamp): "one ray" guesses the soft edge of a shadow from how near one ray passes a shape: fast, but where two shadows meet it shows a fold. "whole lamp" sends the rays of neighbouring pixels to different places on the lamp and takes their mean: a clean soft shadow, also while it plays, for one pass more; a picture that stands still gets cleaner yet. On the Web target only with "soft on the web"
- pointShadows = 0 (0 to 1): how dark the shadows are that points cast, on each other and on every other surface in this Shade: grains, dust, a flock. They come from the first Light, so wire one in; how soft they are is its "softness". The points come from every Render Points this Shade lights, and the triangles of every Render Mesh: they cast sharp shadows, on themselves too
- meshShadows = "first lamp" (one of first lamp | every lamp): for "point shadows": which Lights give the triangles of a Render Mesh a sharp shadow. "first lamp": the first Light, as for points. "every lamp": every Light of this Shade (up to 8), the sun and every lamp, from one map for all meshes: a lamp by a house throws the shadows of the trees around it. Each lamp that is on costs about as much as the first does; one that is off, or has shadows off, costs nothing. A part of a model that glows casts no shadow of a lamp (a lamp mostly sits inside it), only of a sun
- shadowRoom = 100 (5 to 1000): for "point shadows": how far from the middle of the canvas points still cast a shadow, in % of its height. Smaller is sharper
- glassShadow = "solid" (one of solid | clear) [only when glass is real]: the shadow of clear shapes of the world. "clear": light goes through them, as much as "clear" says, and takes on their colour, deeper where they are thicker (see "reach"). It goes straight on, so it draws no bright lines. "solid": they cast the shadow of something closed, as older graphs do. A surface that takes "clear" from a map stays solid
- glassCaustics = 0 (0 to 4) [takes no wire] [only when glassShadow is clear]: how much of the light that clear shapes of the world bend together is shown: the bright spots and lines in the shadow of glass, and next to it. 0 is none, 1 is as much as there is. The light of the first Light is followed from the lamp through the glass (see "index") to where it lands on the shapes of the world. It needs "glass shadow" on clear and a Light
- smokeDensity = 3 (0 to 200): how dark the shadow of the smoke is: the same number as "density" of the Volume Render that shows it
- smokeLight = "rays" (one of rays | map): with "caustics": how the light of a lamp finds out how the smoke in its way bends it. "rays": every pixel walks to the lamp five times. "map": every lamp walks once through the smoke for a map of what it meets, and the pixels walk once for the shadow and read the rest from the map: the same shadow, about the same caustics for less than half the work, the patterns a little rounder. Lamps after the fourth still walk. Only with a Light wired
- caustics = 0 (0 to 50): how much what is wired into "smoke" bends the light, as water and glass do: bright lines and spots in its shadow, where the light is drawn together. Wire the points of a fluid through a Points to Density into "smoke"; with "smoke" at 0 it bends the light without a shadow
- reflections = 0 (0 to 1): how much of a mirror the surface is: the world shows in it, and where there is none the colour of "environment"
- matte = 0 (0 to 1): how matte the mirror and the glass are: 0 is sharp, 1 is as dull as "rough" says. Near things then show clearer than far ones, as in brushed metal or frosted glass. It needs "reflections" or "clear"
- bounce = 0 (0 to 3): how much light the shapes of the world throw on each other. 0 is none, 1 is as in the real world. What hides in a corner then also gets less of "ambient"
- glowLamps = "found" (one of found | asked): how bounced light finds the shapes that glow. "found": only when a bounced ray happens to meet one, so a small bright shape gives specks that take long to settle. "asked": every bounced ray also asks a place on it for its light and checks that nothing is in between, as a Render does, so the light of a glowing ball or panel on what is around it is calm at once, for one ray more. Only in a world of exact shapes where every shape that glows is a sphere or a box (a Shape 3D); elsewhere it does nothing. It does nothing without "bounce"
- bounceFilter = "soft" (one of soft | edges): how the grain is taken out of bounced light. "soft" smooths it wide along each surface: calm, but a patch of light that bounces off a bright shape is spread out too. "edges" smooths in a few passes that stop where the light itself changes more than its grain (a-trous, as SVGF does): the patch keeps its edge, and the grain goes as well, for three or four passes more. A Render keeps "soft". It does nothing without "bounce"
- occlusion = 0 (0 to 4): how much less of "ambient" reaches a place that is shut in by the shapes of the world: dark seams where shapes meet and in every fold. 0 is none, 1 is as it is, more is darker
- occludes = "ambient" (one of ambient | all): what "occlusion" keeps out of a place that is shut in. "ambient": the soft light from all around. "all": also what the surface mirrors at its rim and in its gloss, so hollows and the floor under a shape do not glow
- occlusionReach = 40 (1 to 1000): for "occlusion": how far around a place it looks for something that stands in the way, in pixels: low darkens only the seams, high whole corners
- denoise = 1 (0 to 1): takes the grain out of a matte mirror, matte glass and bounced light, by keeping light over the last pictures and smoothing what is left: 1 is on, 0 is off and shows the bare rays of one picture. It does nothing without "matte" or "bounce"
- index = 1.33 (1 to 3): how strongly a clear surface bends the rays to the world: 1 is air, 1.33 water, 1.5 glass, 2.4 diamond
- dispersion = 0 (0 to 1): how much the glass splits light into its colours, as a prism or a gem does: violet bends more than red, so the edges of what is seen through it get rainbow fringes. 0 is none; real glass is about 0.02, diamond 0.04, and 0.1 to 0.3 shows it well. With a "world" each ray takes a colour of its own: a few per picture, that settle into a quiet picture when nothing moves (see "denoise"). Without one the picture in "behind" is split, three times a little apart: sharp at once. It needs "clear"
- worldColour = [0.8,0.8,0.8] (a list of 3): the colour of the shapes in the world that have none of their own, in a mirror, through a clear surface and in the light it throws on other shapes ("bounce"). Give it the colour of the surface that shows the same shapes
- edges = "plain" (one of plain | smooth): how the outline of a surface is drawn, and the place where one stands in front of another. "smooth" works every pixel on such an edge out four times, so it has no steps. It is at its best with a Volume Surface on grid "picture"; "plain" takes every pixel once, as older graphs do
- tone = "off" (one of off | film | true | open): how the light becomes a picture. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip, also the highlights of a Studio Light in "around"
- exposure = 0 (-8 to 8) [only when tone is film or true or open]: the whole picture brighter or darker, in stops: +1 is twice the light
- angle = -135 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left
- elevation = 40 (1 to 90): how far the light stands in front of the canvas, in degrees: 90 shines from where you look
- intensity = 1.2 (0 to 10): how bright

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"rayLook":"surface","matte":1,"denoise":1,"tone":"film","glass":"real","glassShadow":"clear","edges":"smooth","softShadows":"whole lamp","softOnWeb":"on","bounceFilter":"edges","glowLamps":"asked","smokeLight":"map","fieldat":"each"}

## Used in
- recipe "Solid letters in 3D"
- recipe "Sparks that light a word"
- recipe "One solid, two letters"
- recipe "Blocks in the light"
- recipe "Lines that flow"
- recipe "A landscape of points"
- example "Rays: a gold ring in a photo studio"
- example "Displace: a ball becomes a rock, in three steps"
- example "Mesh In: a model of your own in the light"
- example "Damage: painted letters with broken edges"
- example "Deform: a word that is wrung, slowly"
- example "Masks: worn paint and dust on a gear"
