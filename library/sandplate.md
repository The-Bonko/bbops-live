# sandplate: Sand Plate
Shelf: Recipes

Sand on a plate that rings: the grains slide to where the plate stands still, and draw its figure in the light. Wire the "audio" of an Audio In into it and every chord has a figure of its own, and every kick throws the sand up; without sound "figure" says it, and the mouse blows the sand away. "grains" is how many there are on the Desktop target; on a phone a twelfth of that, larger, and in a render a third more. Inside are a Standing Wave, a Points block with a Point Flow and three Point Forces, and a Lit Points: press I to see them, and "Make editable" to give the plate another shape. "points" are the grains, for a look of your own, and "camera" is what you look through, for what else stands on the plate.

## In
- audio (audio): the "audio" of an Audio In or an Audio Hub: its notes make the figure, its kick throws
- hit (value): throws the sand as well: the seconds since something happened, such as "click" of a Pointer or a Button
- surface (surface): something that stands on the plate in the same light: the "surface" of a Volume Surface (or of a Surface, for glass or metal) that looks through "camera"
- surface2 (surface): another one
- around (color): what is all around, for gold and glass to mirror: a Studio Light, or a photo of a room all the way round
- every slider with a number, as "p:<name>", but grains

## Out
- out (color)
- points (points)
- camera (camera) "camera"

## Sliders (name = start value, range)
- grains = 786432 (1000 to 1048576) [takes no wire]: how many grains there are on the Desktop target. Fewer are not larger: that is "size"
- figure = 8 (0 to 16): the figure of the plate: how many petals it has, and with more petals fewer rings. In between two whole numbers one flows into the next. A chord in the sound adds its own
- throw = 1 (0 to 4): how hard a kick throws the sand up
- settle = 1 (0 to 4): how fast the sand finds its place again: 0 leaves it where it falls
- light = -28 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front
- mellow = 0.65 (0 to 1): how gentle the light is: 0 is a hard low sun, with bright sand and sharp shadows, 1 a large window on a grey day
- wide = 1 (0 to 8): how wide and high the ridges of sand are
- sand = [0.93,0.84,0.7] (a list of 3): the colour of the sand
- flying = [0.78,1,0.24] (a list of 3): the colour a grain gets when it flies up
- size = 1 (0.1 to 10): how large the grains are
- heap = 0.5 (0 to 1): what the light sees: 0 is every grain by itself, 1 the heap they lie in, with a smooth surface
- shine = 0.25 (0 to 5): how much the sand shines: 0 is dry powder, 1 is wet, more is glass
- turn = 0 (-3600 to 3600): turns the figure on the plate, in degrees, and the sand goes after it: wire a Time into it for a plate that never stands still
- tilt = 48 (0 to 90): how far you look from the side: 0 is straight from above
- zoom = 1.2 (0.05 to 10): larger or smaller
- blur = 18 (0 to 200): how blurry what is out of focus gets, in pixels

## Presets
- Powder: {"size":0.6,"heap":0.75,"shine":0,"wide":2.2,"mellow":0.85}
- Wet sand: {"size":1,"heap":1,"shine":1.5,"wide":1.2}
- Beads: {"size":2.4,"heap":0,"shine":2,"wide":1.6}
- Against the light: {"light":-85,"heap":0.7,"wide":1.4,"mellow":0.2}
- Wild: {"throw":2.4,"settle":0.45,"wide":1.8}

## Used in (2, the recipes and the smallest first)
- recipe "Sand on a plate"
- example "Sand, gold and glass on music"
