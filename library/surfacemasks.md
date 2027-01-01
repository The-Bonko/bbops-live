# surfacemasks: Surface Masks
Shelf: Light

Finds the edges, the hollows and the top of a solid, each as a mask from 0 to 1: for worn edges, dirt in the corners and dust. Wire in the "surface" of a Volume Surface. Straight out of here a mask is very even: multiply it with a Noise that goes through a Map, and put a Levels behind it, so it breaks up as real wear does. Then wire it into "mask" of a Blend of two colours for "source" of a Surface, or into "roughMap" or "reliefMap". It only works on volumes (Shape 3D, Extrude, Volume Combine, Volume Displace), not on points or a fluid. For a flat height (embossed letters, a relief from a picture) the outputs "edges" and "cavities" of a Height to Normal give the same two masks.

## In
- surface (surface): the "surface" of a Volume Surface, also through a Surface
- every slider with a number, as "p:<name>"

## Out
- edges (mono) "mask"
- cavities (mono) "mask"
- above (mono) "mask"

## Sliders (name = start value, range)
- width = 12 (0.5 to 300): how far an edge reaches onto the sides next to it, in pixels. Dents that are smaller than this do not count
- edge = 1 (0 to 20): at 1 a right angle is white. Higher also shows blunt and rounded edges
- reach = 50 (1 to 1000): how far around a place it looks for something that stands in the way, in pixels: low finds cracks, high whole corners
- cavity = 1.5 (0 to 20): how quickly a hollow is white
- from = "above" (one of above | below | left | right | front | back): from which side it comes: "above" for dust and snow, "below" for damp, a side for rain or paint
- slope = 50 (0 to 180): how steep the surface may be, in degrees: at 0 only what lies flat, at 90 up to upright walls
- soft = 20 (0 to 90): how gradually it ends there, in degrees
- attach = "world" (one of world | object): "world": above is above, also when the shape turns over. "object": it stays on the side it lies on, and turns with a Shape 3D or an Extrude

## Used in (1, the recipes and the smallest first)
- example "Masks: worn paint and dust on a gear"
