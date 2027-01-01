# litpoints: Lit Points
Shelf: Recipes

Lights points as real grains: every point is a little ball with a lit side, that covers what is behind it and throws a shadow on the others. For sand, dust, beads and snow; for sparks and glowing dust a Render Points with a Glow is enough. "heap" lets the light follow the shape of the heap they lie in, "blur" puts what is far out of focus. Wire a Volume Surface into "surface" and it stands in the same light, with the shadows of the points on it. Inside are a Render Points, a Point Normal, two Lights, a Shade and a Depth of Field: press I to see them, and "Make editable" to change more.

## In
- points (points): the points to light; their colour is that of the grain
- camera (camera): a Camera to look through; without one you look straight from the front
- surface (surface): something else that stands in the same light: the "surface" of a Volume Surface or of another Render Points
- surface2 (surface): another one
- surface3 (surface): another one
- around (color): what is all around, for gold and glass to mirror: a Studio Light, or a photo of a room all the way round
- every slider with a number, as "p:<name>"

## Out
- out (color)
- depth (mono) "depth"

## Sliders (name = start value, range)
- size = 1 (0.05 to 20): how large the grains are, in sizes of the points
- heap = 0.5 (0 to 1): what the light sees: 0 is every grain by itself, 1 the heap they lie in, in between both
- light = -28 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front
- shadow = 1 (0 to 1): how dark the shadows are that the grains throw
- blur = 16 (0 to 200): how blurry what is out of focus gets, in pixels
- colour = [1,0.93,0.82] (a list of 3): the colour of the light
- low = 24 (1 to 90): how high the light stands, in degrees: low gives long shadows
- soft = 0.4 (0 to 1): how soft the shadows are: 0 is a hard edge, as in the sun, 1 the light of a large window. A shadow gets softer the further it falls
- strength = 2.6 (0 to 10): how bright the light is
- rim = 0.3 (0 to 10): how bright a second light is, from the other side
- rimcolour = [1,0.45,0.2] (a list of 3): the colour of the second light
- sky = 0.2 (0 to 3): soft light from all around, so the dark side is not black
- shine = 0.25 (0 to 5): how much a grain shines: dry sand hardly, a bead a lot
- metal = 0 (0 to 1): 1 is a metal in the colour of the grain, such as gold
- focus = 0.55 (0 to 1): what is sharp: 1 is the nearest place, 0 the furthest
- normals = "from the heap" (one of from the heap | of the points): how "heap" knows the shape: from how thick the points lie, seen from the front (sand on a plate), or by the normal the points carry already (points on a ball, after a Point Normal)

## Presets
- Sand: {"heap":0.6,"low":20,"shine":0.1,"sky":0.15}
- Dust: {"size":0.6,"heap":0.2,"shadow":0.6,"blur":45,"sky":0.4,"shine":0,"low":35}
- Beads: {"size":2.4,"heap":0,"shine":2,"low":45,"sky":0.45,"blur":8}
- Gold: {"size":1.3,"heap":0.3,"metal":1,"shine":2,"sky":0.7,"strength":6,"rim":1.2,"low":30}

## Used in (2, the recipes and the smallest first)
- recipe "Beads in the light"
- example "Sand, gold and glass on music"
