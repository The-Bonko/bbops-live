# noise: Noise
Shelf: Generate
Write "version": 2 beside its "type"

Soft noise between 0 and 1. It is fixed to the document, so it scrolls along with the page. "flow" is a stream that goes around its hills, as a direction (x, y). Everything that moves it is under Motion. It is a sum of layers, each finer than the one before: Layers says how they differ, Warp folds the pattern, Range sets what comes out. "volume" is the same noise at every place in space, as the density of a volume: for a Math or a Remap on a volume, or a Volume Render.

## In
- shift (vector): moves the noise sideways, in pixels (x, y)
- time (any): what it counts on, in seconds; the clock when nothing is wired in
- every slider with a number, as "p:<name>"

## Out
- out (mono)
- flow (vector) "flow"
- volume (volume)

## Sliders (name = start value, range)
- scale = 120 (5 to 800): size of the pattern, in pixels (or in % of the canvas height: "unit")
- unit = "pixels" (one of pixels | %): what "scale" counts in. "%" is % of the canvas height: the pattern is then as large on every canvas, and it fits a volume, which counts that way too (14 is about 150 pixels on a canvas 1080 high)
- speed = 0.2 (0 to 3): how fast the pattern changes where it is; 0 holds it still
- detail = 0.5 (0 to 1): how much fine structure: how strong every next layer is against the one before it (roughness)
- basis = "value" (one of value | perlin | simplex | worley | gyroid): the noise underneath: "value" is soft blobs (smoothly blended, no lattice lines), "perlin" has more structure and no flat spots, "simplex" is rounder and without a grid in it, "worley" is cells (the distance to the nearest of scattered points), "gyroid" is waves that run into each other as the walls of a sponge or a membrane, with "ridged" thin walls and with "push" rock
- type = "smooth" (one of smooth | ridged | billow): "ridged" makes sharp ridges, "billow" sharp valleys (cloud edges)
- stretch = 1 (0.1 to 50): draws the pattern out along "angle": 4 is four times as long (wood, brushed metal, streaks)
- angle = 0 (-180 to 180): turns the pattern around the middle of the canvas, in degrees; with "stretch" the way it is drawn out (0 is sideways, 90 is down)
- offsetX = 0 (-10000 to 10000): moves the pattern to the right, in pixels
- offsetY = 0 (-10000 to 10000): moves the pattern down, in pixels
- layers = "3" (one of 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8): how many layers of finer noise are added (octaves); "detail" says how strong each next one is
- lacunarity = 2 (1.2 to 4): how much finer every next layer is: 2 is twice as fine
- terrain = 0 (0 to 1): where the fine layers show: 0 is everywhere, 1 only on the bright parts, so the dark valleys stay smooth and the tops get rough
- layerX = 0 (-10000 to 10000): moves every next layer this much further to the right than the one before it, in pixels; with keys or a Drive the layers slide over each other
- layerY = 0 (-10000 to 10000): the same, downwards
- layerturn = 0 (-180 to 180): turns every next layer this much further, in degrees, around the middle of the canvas
- push = 0 (0 to 3): every next layer is pushed aside by what the layers before it add up to, so the fine ones follow the coarse ones: folded rock, flowing cells. 0 is off
- layerstretch = 1 (0.1 to 8): draws every next layer out this much more than the one before it: the coarse shapes stay round and the fine ones become fibres (below 1 they go the other way)
- slice = "off" (one of off | on): the noise fills space, and this picture is one flat cut through it: "on" lets you move that cut with "z"
- z = 0 (-4000 to 4000): for "slice": where the cut is, in pixels towards you. A Point Noise of the type "noise" with the same scale, speed and layers (and here the noise "value") reads the same space
- warp = "off" (one of off | on): "on" pushes the places around with noise of its own (domain warp): the pattern swirls and folds
- warpby = 0.5 (0 to 3): for the warp: how far places are pushed, in sizes of the pattern
- warpsize = 0.59 (0.1 to 10): for the warp: how large the folds are, in sizes of the pattern: small is crumpled, large is a slow bend
- folds = "1" (one of 1 | 2 | 3 | 4): for the warp: how often the folded pattern is folded again (marble, smoke, liquid). Each time costs two more noises
- seed = 0 (0 to 99): another seed is another pattern; a wire on it makes the pattern jump
- driftX = 0 (-500 to 500): the pattern slides sideways, in pixels per second
- driftY = 0 (-500 to 500): the pattern slides up or down, in pixels per second
- evolve = 0 (0 to 3): how much faster every next, finer layer changes than the one before it (turbulence that develops); 0 is all at the same "speed"
- loop = "off" (one of off | on): comes back to where it began after "period" seconds, without a jump (twice the work)
- period = 4 (0.1 to 60): for "loop": the seconds of one round
- contrast = 1 (0 to 20): around the middle grey: above 1 is harder, below 1 flatter. What goes past black or white is cut off
- balance = 0.5 (0 to 1): more dark or more light, while black and white stay: 0.5 leaves it, lower leaves only the tops, higher only the valleys
- low = 0 (-10 to 10): what comes out where the noise is 0; with "low" above "high" it is turned round
- high = 1 (-10 to 10): what comes out where the noise is 1

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"basis":"simplex","fieldat":"each"}

## Used in (45, the recipes and the smallest first)
- recipe "Histogram select"
- recipe "Colours that flow"
- recipe "Height blend"
- recipe "Highpass"
- recipe "Text that wobbles"
- recipe "Marble"
- recipe "Kaleidoscope"
- recipe "Worn edges"
- recipe "Stains and dust"
- recipe "Lines of a map"
- recipe "Slope blur"
- recipe "Recursive grid"
- and 33 more
