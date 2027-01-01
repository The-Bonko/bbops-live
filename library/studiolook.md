# studiolook: Studio Look
Shelf: Recipes

Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow. Wire the shapes into "volume": a Shape 3D, an Extrude, a Points to Volume, a Volume Combine. It gives the picture; "surface" goes into a Shade of your own. A shape with a colour of its own keeps it. Inside are a Shape 3D (the floor), a Volume Combine, a Volume Surface, a Studio Light, a Light and a Shade: press I to see them, and "Make editable" to change more.

## In
- volume (volume): the shapes that stand in the studio
- camera (camera): a Camera to look through; without one you look straight from the front
- light (light): more lamps, beside its own
- every slider with a number, as "p:<name>"

## Out
- out (color)
- surface (surface)

## Sliders (name = start value, range)
- floor = 80 (-100 to 200): how low the floor lies, in % of the canvas height
- strength = 1.9 (0 to 10): how bright the lamp is
- softness = 0.3 (0 to 1): how soft the shadows are
- fill = 0.4 (0 to 3): how much soft light comes from all around: more is flatter and brighter, less is darker in the shadows
- occlusion = 1 (0 to 4): how dark the seams are where shapes meet, and every fold
- ground = [0.9255,0.8863,0.9216] (a list of 3): the colour of the floor
- studio = "white room" (one of white room | soft box | two strips | ring light | sky and horizon): the room around the shapes: what a glossy shape mirrors, and where the soft light from all around comes from. A white room with a soft box overhead, one soft box in a dark room, two strips, a ring of light, or a sky
- mirror = 1 (0 to 5): how bright that studio is in what mirrors it
- bounce = 0.6 (0 to 3): how much light the shapes and the floor throw on each other
- detail = "full" (one of full | fine): how fine the picture is worked out: "fine" is twice as fine each way again, for the cleanest edges, and costs about four times as much. (The studio already works a project out twice as fine)
- cache = "none" (one of none | 96 | 128 | 192): keeps the shape in a box of that many cells each way, worked out once per picture. For a shape that is heavy and moves (a Volume Repeat with "smooth", a warp, many joins): the light then reads the box and not the whole chain, which is many times faster. It is as sharp as its cells: set "smooth" to soft with it
- smooth = "sharp" (one of sharp | soft): how the surface finds which way it faces: "soft" for shapes kept in cells, such as a Points to Volume

## Presets
- Soft box: {}
- High key: {"strength":2.8,"softness":0.6,"fill":1,"occlusion":0.6}
- Low key: {"strength":3.2,"softness":0.08,"fill":0.08,"occlusion":1.6,"bounce":0.3}
- Product: {"studio":"two strips","mirror":2,"strength":1.8,"fill":0.5}

## Used in (14, the recipes and the smallest first)
- recipe "A soft 3D shape on a floor"
- recipe "Dents on one side only"
- recipe "A stone that is broken at one end"
- recipe "A bottle from its outline"
- recipe "A morph that wipes through"
- example "Mushrooms: a shape written as code"
- example "Coral: it grows out of a letter"
- example "Melting grid: one ball, repeated"
- example "Meltdown: a word runs out into a puddle"
- example "Word morph: one word becomes another"
- example "Lava lamp: a word in goop"
- example "Trail: a ball that draws a knot in the air"
- and 2 more
