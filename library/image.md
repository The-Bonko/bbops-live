# image: Image
Shelf: Generate

A picture as input: a file you choose, or an address. It keeps its own sharpness, whatever the quality. "cover" fills the canvas, "contain" shows all of it, "stretch" ignores its proportions. "mask" is where the picture is. "repeat" lays it again and again past its edges, for a texture: wired into a Map, the picture then covers a surface of any size. A graph can hold more than one Image (a colour, a normal map and a roughness of one material), each a picture of its own.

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
- repeat = "off" (one of off | tile | mirror): past the edges of the picture: nothing ("off"), the picture again ("tile", for a picture made to tile), or the picture again with every other one turned over ("mirror": any picture then runs on without a seam). Not in a block of a Layout
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit

## Used in (11, the recipes and the smallest first)
- recipe "A picture as letters"
- recipe "A newspaper print"
- recipe "A picture in two colours"
- recipe "Brush strokes along a photo"
- recipe "Pixel sort along the picture"
- recipe "A picture in dots"
- example "Rain on a window: drops run, the glass mists over"
- example "A photo engraved in lines"
- example "Poured photo: a photo of a heron as a thick sheet of liquid that stands on the floor, sags and spreads out, the picture stretching and folding with it, on lavender"
- example "Points with memory: a picture that lets go"
- example "A photo that cracks and falls in a heap of shards"
