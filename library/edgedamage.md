# edgedamage: Edge Damage
Shelf: Recipes

Breaks pieces out of the edges of a solid: a block becomes an old stone, letters look hewn. Flat sides stay whole, and the outline and the shadows change with it. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire it into "world" of a Shade for shadows and mirrors. Inside are a Volume Measure on "edges" (where the edges are), a Math (only inside "mask"), a Remap (how much of them counts), a Volume Noise (the bites) and a Volume Combine that cuts the bites out only where the edges are: press I to see them, and "Make editable" to cut with a shape of your own. With a "colour" the broken faces get it, as what lies under the paint.

## In
- volume (volume): the solid whose edges break
- mask (volume): where the edges may break: only inside this solid, a hidden Shape 3D over one end. Its rim is sharp: a Volume Blur on "density" in front of it makes it soft. Without it everywhere
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- amount = 0.6 (0 to 1): how much of the edges is broken: at 0 nothing, at 1 nearly all of it
- reach = 6 (0.2 to 40): how far from an edge a bite can reach, in % of the canvas height. Keep it below half of how thick the shape is
- scale = 16 (1 to 400): how large the bites are, in % of the canvas height
- rough = -0.2 (-1 to 1): how much of the noise is bite: more gives larger chips with thinner crests between them
- seed = 0 (0 to 1000): another number breaks other pieces
- layers = "3" (one of 1 | 2 | 3): how rough the broken faces are: more is rougher and costs more
- colour = "as the shape" (one of as the shape | own colour): the colour of the broken faces: that of the shape, or "inside"
- inside = [0.867,1,0.459] (a list of 3): for "own colour": the colour that comes out under the paint

## Presets
- Old stone: {}
- Hewn: {"amount":0.75,"reach":8,"scale":30,"rough":-0.1,"layers":"1"}
- Crumbled: {"amount":0.85,"reach":3.5,"scale":7,"rough":-0.15}
- Painted: {"amount":0.45,"colour":"own colour"}

## Used in (2, the recipes and the smallest first)
- recipe "A stone that is broken at one end"
- example "Damage: painted letters with broken edges"
