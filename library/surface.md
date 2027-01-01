# surface: Surface
Shelf: Light

Gives a surface a look of its own, for a Shade that lights several surfaces together. Wire the "surface" of a Render Points or a Fluid Surface into it, or make a surface out of a picture with its depth and normal. Then wire its "surface" into a Shade. Displaying it shows the surface in a light from the top left.

## In
- surface (surface): the surface that gets this look
- source (color): other colours for the surface. Without a wire into "surface": its colours (nothing wired is light grey)
- depth (mono): another depth, in pixels from the camera. Without a wire into "surface": its depth (nothing wired: it lies in the canvas)
- normal (color): another normal. Without a wire into "surface": its normal (nothing wired: it is worked out from the depth)
- thickness (mono): another thickness, in pixels: how much there is to look through
- roughMap (mono): how rough it is at every place, from 0 to 1; it takes the place of "rough"
- clearMap (mono): how see-through it is at every place, from 0 to 1; it takes the place of "clear"
- reliefMap (mono): a height at every place, white is high: scratches, pores, the grain of stone. It bends the light on top of the shape of the surface; see "relief". Put a Map in front of it to keep it on the shape
- lookMap (mono) "look mask": where this look counts, from 0 to 1: at 1 the surface has the look of this node, at 0 the look it came in with, and in between the two are blended, slider by slider. Wire the "material" of a Fluid Surface into it and two materials flow into each other as the fluid mixes. It needs a surface that has a look already (a Fluid Surface, another Surface)
- every slider with a number, as "p:<name>"

## Out
- surface (surface)

## Sliders (name = start value, range)
- gloss = 0.5 (0 to 5): how strong the shine of the lamps is. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- rough = 0.35 (0.05 to 1): low is a small sharp shine, high a wide dull one. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- metal = 0 (0 to 1): how much of a metal it is: 1 is gold, copper or steel, in the colour of the surface. A metal has no colour of its own but mirrors what is around it in that colour, so give it something to mirror: a picture in "around" of the Shade, or shapes in its "world". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- film = 0 (0 to 1): a thin film on the surface, as on a soap bubble or a pearl: its colours turn through the rainbow with the angle you look at it. 0 is none. It shows best on something round with a little "gloss". A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- relief = 30 (-1000 to 1000): how high the white of "reliefMap" stands above the surface, in pixels; below 0 it goes in. Only the light changes: the outline and the shadows stay those of the shape
- fresnel = 0.5 (0 to 3): how strongly it mirrors what is around it where it turns away from you, at its rim. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- clear = 0 (0 to 1): how much you see through it of the surfaces behind it, and of the picture in "behind" of the Shade. A field wired into it is read at every place of the surface (put a Map in front of it to keep a pattern on the shape)
- refraction = 40 (-500 to 500): how far it bends what is behind it, in pixels
- reach = 80 (1 to 5000): how thick it is, in pixels, where what is behind it has the colour of the surface; thinner is clearer, thicker is darker
- haze = 0 (0 to 200): how blurry what is behind it gets where it is thick, in pixels: frosted glass. 0 is clear

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (10, the recipes and the smallest first)
- example "Mesh In: a model of your own in the light"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Inside the sphere: a Falloff in space colours lit 3D letters only where they lie inside it"
- example "Glass: a glass b in front of an ink b, on lime"
- example "Sand, gold and glass on music"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Dispersion: a gem that splits light into a rainbow"
- example "Displace: a ball becomes a rock, in three steps"
- example "Masks: worn paint and dust on a gear"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
