# volumedamage: Volume Damage
Shelf: Volume

Breaks pieces out of the edges of a solid: a block becomes an old stone, letters look hewn. Flat sides stay whole. The outline and the shadows change with it, and the broken faces can have a "colour" of their own. Put it between a Shape 3D, an Extrude or a Volume Combine and a Volume Surface, and wire the same volume into "world" of a Shade for shadows and mirrors. For paint that is worn off without a dent use Surface Masks: that is much cheaper. A Volume Displace in front of it gives the whole surface dents too.

## In
- volume (volume): the solid whose edges break
- mask (volume): where it works: a second solid. Inside of it the bites are whole, outside they fade over "feather", and far from it the shape is as it was. Without it they are everywhere
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- amount = 0.6 (0 to 1): how much of the edges is broken: at 0 nothing, at 1 nearly all of it
- reach = 40 (1 to 1000): how far from an edge a bite can reach at most, in pixels. Keep it below half of how thick the shape is
- scale = 16 (1 to 400): how long the bites are, in % of the canvas height
- layers = "3" (one of 1 | 2 | 3): how rough the broken faces are: more is rougher and costs more
- colour = [0.8,0.8,0.8] (a list of 3): the colour of this shape. A Volume Surface gives it in "surface" and "color", and it shows in mirrors, through glass and in bounced light
- attach = "object" (one of object | world): "object": the bites move and turn with a Shape 3D or an Extrude. "world": they stay where they are, and the shape goes through them. Behind a Volume Combine it is always the world: give each shape a Volume Damage of its own to let them go along
- seed = 0 (0 to 1000): another number breaks other pieces
- feather = 40 (1 to 1000): for "mask": over how far outside the mask it fades, in pixels. Little of it is a steep rim, and costs more steps

## Used in
- recipe "A stone that is broken at one end"
- example "Damage: painted letters with broken edges"
