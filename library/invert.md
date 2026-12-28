# invert: Invert
Shelf: Adjust

One minus the input: what was 1 becomes 0. Of a picture it inverts the colour and leaves the coverage alone. It takes Points as well: then it works on one number of every point ("on"), and "to" says where the answer goes. And it takes a volume: then it works on one row of it at every place in space ("on"), and "to" says which row gets the answer.

## In
- source (any): what to turn round
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- no slider takes a wire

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

## Used in
- recipe "A floor that falls where you click"
- recipe "Letters that break where you click"
- recipe "A picture that breaks into pieces"
- recipe "Glass that breaks and falls"
- example "Points with memory: a picture that lets go"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "Hand Tracker: paint over yourself with your fingers"
- example "Hand Tracker: paint yourself onto the paper"
- example "Stones in sand: two heights laid over each other by how high they stand, with worn rims and dirt between them"
- example "Cracks: break through a palette of glass"
- example "A photo engraved in lines"
