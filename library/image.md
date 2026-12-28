# image: Image
Shelf: Generate

A picture as input: a file you choose, or an address. It keeps its own sharpness, whatever the quality. "cover" fills the canvas, "contain" shows all of it, "stretch" ignores its proportions. "mask" is where the picture is. A graph can hold one Image node for now.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (color)
- mask (mono) "mask"

## Sliders (name = start value, range)
- src = "" (text): the address of a picture, or choose a file
- fit = "cover" (one of cover | contain | stretch): "cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- scale = 1 (0.05 to 5): 2 is twice as large
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit

## Used in
- recipe "Brush strokes along a photo"
- recipe "Pixel sort along the picture"
- recipe "A picture in dots"
- recipe "A picture as letters"
- recipe "A newspaper print"
- recipe "A picture in two colours"
- example "Points with memory: a picture that lets go"
- example "Rain on a window: drops run, the glass mists over"
- example "Rain on a window, made of blocks: drops are born on the peaks the rain makes"
- example "A photo under water that the hand stirs, made of blocks"
- example "A photo engraved in lines"
- example "A photo that cracks and falls in a heap of shards"
