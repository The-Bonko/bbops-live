# heighttonormal: Height to Normal
Shelf: Filter

Turns a height into a normal: which way every place of a relief faces. White is high. Wire a Noise, a Shape with a Blur or any grey picture into it, and what comes out into "normal" of a Shade, a Surface or a Light Cast. That is for a flat picture. To put a relief on a shape in space, wire the height itself into "reliefMap" of a Surface or a Shade: a normal takes the place of that of the shape. The outputs "edges" and "cavities" are masks of the relief itself, as a painter takes them from the maps of a mesh (Curvature, Cavity): where it bends out, as the rims of embossed letters whose paint wears off first, and where it lies low between higher ground, where dirt stays. For a solid in space the Surface Masks does the same.

## In
- height (mono): how high every place stands, from 0 to 1
- every slider with a number, as "p:<name>"

## Out
- out (color) "normal"
- edges (mono) "mask"
- cavities (mono) "mask"

## Sliders (name = start value, range)
- relief = 30 (-1000 to 1000): how high white stands above black, in pixels: more is steeper. Below 0 white goes in
- reach = 3 (0.5 to 60): how far apart it compares, in pixels: more is smoother, and loses small shapes
- width = 6 (0.5 to 200): edges: how far an edge reaches onto the flat next to it, in pixels. Bumps smaller than this do not count
- edge = 1 (0 to 20): edges: how quickly a rim is white. Higher also shows soft and rounded rims
- around = 30 (1 to 500): cavities: how far around a place it looks for higher ground, in pixels: low finds cracks and grooves, high whole hollows
- cavity = 1.5 (0 to 20): cavities: how quickly a hollow is white

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (2, the recipes and the smallest first)
- example "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them"
- example "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text"
