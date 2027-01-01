# fog: Fog
Shelf: Light

Air you can see, between the camera and what stands in the picture. Wire the picture of a Shade (or a Render Points) into "source" and its depth into "depth". "depth" makes far paler than near. "lit air" shows the light of the lamps in the air: wire a Light in, and the same shapes as the Shade has into "world" for beams between them. A picture in "gobo" of a Light is a stencil in front of that lamp: letters or a pattern become beams of light. Without a depth the picture lies in the canvas, so it also works on a flat picture.

## In
- source (color): the picture that stands in the air: the "out" of a Shade, for example
- depth (mono): how far what is in the picture is from the camera, in pixels: the "depth" of a Shade, a Render Points or a Volume Surface. Nothing wired: the picture lies in the canvas
- world (volume): for "lit air": solid shapes that keep the light out of the air behind them, so beams stand between them. The same volume as in "world" of the Shade
- camera (camera): the Camera the depth was made with. Nothing wired: the one the picture in front of this node was made with
- glow (volume): for "lit air": the light of many points, gathered in space (a Light Gather): every spark gets a halo in the air
- light (light): for "lit air" and "screen": a Light, or a row of Lights. Nothing wired: the default light of this node
- opening (mono): for "screen": where the light comes into the picture (white), such as a window or the sky. Nothing wired: where the depth says nothing stands, or without a depth what is bright in the picture
- every slider with a number, as "p:<name>", but shafts, length, threshold

## Out
- out (color)
- air (color)

## Sliders (name = start value, range)
- mode = "depth" (one of depth | lit air | screen): "depth": the air has one colour, and what is far fades into it. "lit air": the air shows the light of the lamps, with beams past the shapes in "world" and through the stencil of a Light (its "gobo"). "screen": the air of "depth", with beams found in the picture itself, from where it is open towards each lamp (the sky, a window in "opening"): cheap, whatever stands in the picture, but only from what is in it
- amount = 1 (0 to 50): how thick the air is: at 1 about a third is left of what lies one canvas height away
- colour = [0.75,0.8,0.9] (a list of 3): the colour of the air
- reach = 100 (0 to 2000): how far the air goes on behind the canvas, in % of its height: where nothing stands, that is how much air you look into
- ambient = 0.08 (0 to 3): how bright the air is where no lamp reaches it
- glow = 0.35 (-0.9 to 0.9): how much the air glows around a lamp you look towards: 0 is as bright from every side, higher gives a glow around the lamp and brighter beams that come towards you
- beamShadows = "walk" (one of walk | map) [only when mode is lit air]: how the air finds out where the shapes of "world" keep the light out. "walk": every step of the air walks to every lamp. "map": every lamp looks once at the world for a map of how far its light gets, and the air reads that: the same beams for a fraction of the work, the edges as soft as a cell of the map. Lamps after the fourth still walk. With map, a Volume Render that shares a Light with this Fog keeps that light out of the air behind its smoke too, as dark as its density and shadow say (wire the same Light into both). Only with a Light wired
- shadows = 1 (0 to 1): how dark the air is behind the shapes of "world": this is what makes beams. A Light can be set to cast none
- layer = 0 (0 to 400): how thick the layer of fog on the floor is, in % of the canvas height: above it the air thins out. 0 is the same air everywhere
- floor = 100 (-400 to 400): where the floor is for "layer", in % of the canvas height from the top: 100 is the bottom of the canvas
- patchy = 0 (0 to 1): how uneven the air is: 0 is smooth, 1 is banks of fog with clear air between them
- patchSize = 40 (1 to 400): how large the banks of fog are, in % of the canvas height
- drift = 1 (-20 to 20): how fast the banks of fog drift by
- detail = 1 (0.25 to 8): how many steps a ray takes through the air, against what the quality gives (16 for Web, 32 for Desktop, 64 in a Render). Raise it when beams show bands
- grid = "full" (one of fine | full | half): how fine the air is worked out; "half" is four times cheaper and softer, "fine" four times the work
- tone = "off" (one of off | film | true | open): how the light becomes a picture, the same as on a Shade. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip
- exposure = 0 (-8 to 8) [only when tone is film or true or open]: the light of this node brighter or darker, in stops: +1 is twice the light
- angle = -135 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left
- elevation = 30 (1 to 90): how far the light stands in front of the canvas, in degrees: 90 shines from where you look
- intensity = 1.5 (0 to 10): how bright
- shafts = 1 (0 to 20) [takes no wire] [only when mode is screen]: how bright the beams are, against the light of the lamp
- length = 60 (1 to 100) [takes no wire] [only when mode is screen]: how far every place looks towards the lamp for an opening, in % of the way: longer beams, softer
- threshold = 0.8 (0 to 1) [takes no wire] [only when mode is screen]: with nothing in "opening" and no depth: how bright the picture has to be to let light through

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"tone":"film","beamShadows":"map"}

## Used in (3, the recipes and the smallest first)
- example "Fog: beams of light between letters"
- example "Fog and smoke: a cloud that drifts through the beams and cuts them"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
