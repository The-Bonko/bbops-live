# hair: Hair
Shelf: Recipes

Grows hair out of points, lets it swing and lights it. Wire points that face outwards into "points" (a Point Pattern on "sphere", or any points with a Point Normal) and the shape they stand on into "volume": the hair lies over it and it stands in the same light. The colour of a point is that of its hair. Wire the "flow" of a Pointer into "push" and the mouse combs it. Inside are a Strands, a Points block with a Point Force and a Hold Together, a Render Lines, a Light and a Shade: press I to see them, and "Make editable" to change more.

## In
- points (points): the roots: every point is a lock of hair, with the colour of the point
- volume (volume): what it stands on: a Shape 3D, an Extrude
- camera (camera): a Camera to look through; without one you look straight from the front
- push (vector): a direction (x, y) per place that pushes the hair, in pixels per second, such as the "flow" of a Pointer; "comb" says how hard
- around (color): what is all around, for the body to mirror: a Studio Light, or a photo of a room all the way round
- every slider with a number, as "p:<name>"

## Out
- out (color)
- points (points)
- depth (mono) "depth"

## Sliders (name = start value, range)
- length = 220 (1 to 4000): how long the hair is, in pixels
- stiff = 0.2 (0 to 1): how well it keeps its shape: 0 hangs down as thread, 1 stands as wire
- wind = 0.25 (0 to 10): how hard the wind blows through it
- messy = 0.25 (0 to 2): how wild it grows: 0 is combed
- comb = 0.4 (0 to 10): how hard the mouse combs it: what comes in at "push". 0 does nothing
- thick = 1 (0.05 to 20): how thick a hair is
- move = "swings" (one of swings | stands): "swings" gives it weight, so it lags behind and swings on; it has a memory. "stands" has none: it bends in the wind at once, costs less and can be scrubbed
- hairs = "4" (one of 1 | 2 | 4 | 8 | 16 | 32): how many hairs a lock has: every point gives this many, beside each other
- points = "16" (one of 8 | 16 | 32 | 64): how many points a hair has: more bend finer, for long hair
- spread = 10 (0 to 1000): how far the hairs of a lock lie apart, in pixels
- clump = 0.6 (-1 to 1): 1 brings them together at the end, as wet hair; 0 keeps them apart; below 0 they fan out
- gravity = 0.6 (-4 to 4): how heavy it is; below 0 it floats up, as under water
- calm = 3 (0 to 20): how soon it comes to rest: 0 swings on for a long time
- light = -120 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front
- shine = 0.6 (0 to 5): how much it shines
- bodyShadow = 0.6 (0 to 1): how dark the shadow is that the shape in "volume" throws on the hair, and on itself: the hair behind it is out of the light. 0 is none, as it was before

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"shadowAt":"every lock"}

## Presets
- Fur: {"length":90,"stiff":0.45,"messy":0.35,"thick":0.9,"hairs":"8","spread":14,"clump":0.7,"gravity":0.4,"shine":0.4}
- Long hair: {"length":420,"stiff":0.06,"messy":0.1,"wind":0.3,"thick":0.8,"hairs":"8","points":"32","spread":12,"clump":0.5,"gravity":1.4,"shine":0.9}
- Wool: {"length":150,"stiff":0.5,"messy":1,"wind":0.15,"thick":1.3,"hairs":"8","points":"32","spread":18,"clump":0.2,"shine":0.1}
- Under water: {"length":380,"stiff":0.03,"wind":0.8,"messy":0.2,"thick":1.4,"hairs":"2","points":"32","gravity":0,"calm":5,"shine":0.7}

## Used in (2, the recipes and the smallest first)
- recipe "Hair that swings"
- example "Hair that swings, and the mouse combs it"
