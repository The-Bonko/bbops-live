# remap: Remap
Shelf: Adjust

Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion. With limit "clamp" nothing leaves the new range. Of a picture it changes the colour and leaves the coverage alone. With "as" on "levels" it stretches the values between "low" and "high" to 0…1 and bends them with "gamma" (Levels); with "ends: auto" it finds the darkest and the brightest of the picture by itself (Auto Levels, Normalize). It takes Points as well: then it works on one number of every point ("on"), and "to" says where the answer goes. And it takes a volume: then it works on one row of it at every place in space ("on"), and "to" says which row gets the answer.

## In
- source (any): the values to move
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>", but unit, tounit

## Out
- out (as its input)

## Sliders (name = start value, range)
- von = "distance" (one of distance | density | heat | colour | age): A volume: which row of it the node works on, at every place in space. "distance": how far a place is from the surface, in % of the canvas height, below 0 inside. "density": how much there is, 1 inside (what a Noise gives as a volume). "heat": how hot it is. "colour": the colour of the shape. "age": how many seconds ago a place filled up, in a volume that comes out of a block (Block End) or a Volume Trail
- vto = "same" (one of same | distance | density | heat | colour | age): A volume: the row that gets the answer. "same" puts it back where it came from; another row leaves the one that was read as it is. A Ramp on "distance" to "colour" paints rings around a shape, a Remap on "distance" to "density" turns a solid into smoke
- on = "colour" (one of a | b | c | d | name | colour | opacity | size | x | y | height | speed | turn | age | row | random): Points: which number of every point it works on. "a" to "d" are the four numbers a point carries for itself, "name" is one of them by its name. "size", "x", "y" (from the left and the top), "height" (towards you) and "speed" are lengths, see "unit". "turn" is 1 for a full circle, "age" runs from 0 to 1 over its life (in seconds when it lives for ever), "row" from 0 at the first point to 1 at the last, "random" is a chance per point
- name = "value" (text): for "on: name": the name of the number, as the node that writes it calls it (a Point Attribute, a Point Buttons, a Point Noise)
- unit = 100 (0.1 to 4000) [takes no wire] [only when on is size or x or y or height or speed]: how many pixels count as 1 for "on" (for "speed": pixels per second)
- to = "same" (one of same | a | b | c | d | name | colour | opacity | size | turn | push x | push y | push height | speed): Points: where the answer goes. "same" puts it back where it came from. "colour" gives the point that colour, "size" and "opacity" make it that many times as large or as opaque, "turn" turns it (1 is a full circle), "push x", "push y" and "push height" move it, "speed" sets how fast it goes (only inside a block, and it keeps its direction). "a" to "d" and "name" keep it as a number for the nodes after this one; inside a block "b" counts the lives of a point
- toname = "value" (text): for "to: name": the name the number gets; a Point Style or another Adjust node reads it by that name
- tounit = 100 (-4000 to 4000) [takes no wire] [only when to is push x or push y or push height or speed]: how many pixels 1 becomes for "to" (for "speed": pixels per second)
- fromLow = 0 (-2 to 2): this value becomes "to low"
- fromHigh = 1 (-2 to 2): this value becomes "to high"
- toLow = 0 (-2 to 2): where "from low" ends up
- toHigh = 1 (-2 to 2): where "from high" ends up
- limit = "clamp" (one of clamp | none): clamp keeps the result between "to low" and "to high"
- as = "range" (one of range | levels): "range": from one range to another. "levels": the values between low and high stretched to 0…1 and bent with gamma
- ends = "by hand" (one of by hand | auto): levels: "by hand" stretches from "low" to "high". "auto" finds the darkest and the brightest of the picture itself, a step later, and stretches those to 0 and 1: a Distance or a cellular F2 that goes above 1, a camera whose light changes. "low" and "high" then cut into that range
- low = 0 (0 to 1) [only when as is levels]: levels: this value becomes 0. With "ends: auto": how far into the range that was found black begins
- high = 1 (0 to 1) [only when as is levels]: levels: this value becomes 1. With "ends: auto": how far into the range that was found white begins
- gamma = 1 (0.1 to 5) [only when as is levels]: levels: above 1 keeps only the peaks

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in
- recipe "Bevel"
- recipe "Letters that melt together"
- recipe "Dry mud"
- recipe "Letters that grow near the mouse"
- example "Routes: the shortest ways over the hills"
- example "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them"
- example "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text"
- example "Auto levels: a pattern that runs above 1, stretched to 0 and 1 by its own darkest and brightest"
- example "Flood stones: the islands of a thresholded noise, each with a gradient and a colour of its own"
- example "Music as the grooves of a record"
- example "Melting grid: one ball, repeated"
- example "Coral from blocks: the same growth, built open"
