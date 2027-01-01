# volumedisplace: Volume Displace
Shelf: Volume

Pushes the surface of a solid in and out: with a noise in space a ball becomes a rock and letters start to wave, and with a picture or a pattern wired into "height" that comes out of the surface. The outline and the shadows change with it. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. For fine grain and scratches use "reliefMap" of a Surface: that is much cheaper. A Volume Surface behind it takes twice its "steps"; when you still see cracks along a rim, raise them. A Cache behind it makes it cheaper when it stands still or is seen through many rays.

## In
- volume (volume): the solid that gets dents
- height (mono): a picture or a pattern that pushes instead of the noise: black stays where it is, white goes out by "amount". It lies on the shape as a Map does. For both, put two of these nodes behind each other
- mask (volume): where it works: a second solid. Inside of it the dents are whole, outside they fade over "feather", and far from it the shape is as it was. Without it they are everywhere
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- amount = 30 (-1000 to 1000): how far the surface goes out and in at most, in pixels. With "height" it only goes out, and below 0 it only goes in. Much of it on a small "scale" is steep, and costs more steps
- scale = 30 (1 to 400): how large the dents are, in % of the canvas height
- noise = "simplex" (one of simplex | gyroid): "simplex": round dents and bumps, a rock or a ball of clay. "gyroid": waves that run into each other, as the walls of a sponge or a coral
- layers = "1" (one of 1 | 2 | 3): how many noises on top of each other, each half as large and half as deep: more is rougher and costs more
- speed = 0 (0 to 10): how fast the dents change where they are: 0 stands still
- projection = "triplanar" (one of triplanar | front | top | side): from where the height is laid on it, as in a Map. "triplanar": from the front, the top and the side at once, each where the shape faces that way. "front", "top" and "side": straight through from one side, for a picture, a logo or letters; that is cheaper too
- size = 1 (0.01 to 100): how large the height is: at 1 as large as in the canvas, at 2 twice as large. It ends at the edge of the canvas, so make it large enough for the shape to fit in it
- soften = 8 (1 to 300): for "height": how soft its edges are, in pixels. A sharp step in a picture becomes a slope this wide. Little of it on a large "amount" is steep: that costs more steps
- attach = "object" (one of object | world): "object": the dents move and turn with a Shape 3D or an Extrude. "world": they stay where they are, and the shape goes through them. Behind a Volume Combine it is always the world: give each shape a Volume Displace of its own to let them go along
- seed = 0 (0 to 1000): another number is another shape
- feather = 40 (1 to 1000): for "mask": over how far outside the mask it fades, in pixels. Little of it is a steep rim, and costs more steps

## Used in (4, the recipes and the smallest first)
- recipe "A soft 3D shape on a floor"
- recipe "Dents on one side only"
- example "A rock of distances made polygons with sharp facets, ready to save as a GLB"
- example "Displace: a ball becomes a rock, in three steps"
