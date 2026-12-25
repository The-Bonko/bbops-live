# filmin: Film In
Shelf: Generate

A film as input: a file you choose, or an address. Its sound is heard and goes into a render as loud as "volume" says (0: not at all), while the film is in view.  It follows the timeline, so scrubbing shows the picture of that moment and a render takes every picture exactly. A chosen film stays in this browser and is not inside the project file: on another computer you choose it again, or you give it an address. "mask" is where the picture is.

## In
- nothing
- every slider with a number, as "p:<name>", but start, speed, volume

## Out
- out (color)
- mask (mono) "mask"

## Sliders (name = start value, range)
- src = "" (text): the address of a film, or choose a file (mp4 or webm)
- start = 0 (0 to 36000) [takes no wire]: which second of the film plays at the start of the timeline. With keys on it and "speed" at 0 you decide for every moment which second you see
- speed = 1 (-8 to 8) [takes no wire]: 1 is as it was filmed, 0.5 is half as fast, 0 holds it still and below 0 it runs backwards (that one is only smooth in a render)
- end = "loop" (one of loop | hold): after the last picture: start again, or stay on that picture
- volume = 0 (0 to 2) [takes no wire]: how loud the sound of the film is, under the music of an Audio In: 0 is silent, 1 as it was filmed. Only while the film is in view (in a montage: while its clip shows)
- fit = "cover" (one of cover | contain | stretch): "cover" fills the canvas, "contain" shows all of the picture, "stretch" ignores its proportions
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- scale = 1 (0.05 to 5): 2 is twice as large
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit
