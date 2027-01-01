# comp: Comp
Shelf: Utility

Shows another comp of this project, as it is there: change that comp and every node that shows it changes along. The comp is built once, however often it is used. Each Comp node has its own time, which begins when the node comes into view, its own memory for what the comp simulates, and its own values for the sliders the comp puts outside (the green ports of the Input node at its top level). A comp in a smaller format stands in the middle, at its own size. With "in" it stands in a mask of a Layout: it takes the size of that mask and sets itself out in it, or it is scaled to fit.

## In
- nothing
- every slider with a number, as "p:<name>", but start

## Out
- out (color)
- mask (mono) "mask"

## Sliders (name = start value, range)
- memory = "restart" (one of restart | resume | continue | freeze): What it does while nobody sees it (behind a Scenes that shows another scene). restart: it stands still, gives its memory back and starts again when it comes back. resume: it stands still, keeps its memory and goes on where it was. continue: it goes on working unseen. freeze: it stands still and keeps its last picture as well, ready to show at once.
- start = 0 (0 to 600) [takes no wire]: seconds it waits, after it came into view, before its own time begins. Until then it shows nothing. Give twelve buttons twelve numbers and they come in one after another
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- fit = "fill" (one of fill | contain | cover): "fill": the comp gets the size of the mask as its canvas, so a Layout, a Text or smoke in it sets itself out for that size. "contain" and "cover" keep the comp in its own format (or that of the canvas) and scale its picture: all of it, or as large as fills the mask
- x = 50 (0 to 100): centre, in % of the width of the mask
- y = 50 (0 to 100): centre, in % of the height of the mask
- scale = 1 (0.05 to 5): 2 is twice as large
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit

## Used in (5, the recipes and the smallest first)
- example "Cards: one designed card, and every copy has its own title, number, colours and drawing"
- example "Posters: a photo and a title of its own on every poster, and new ones keep coming in"
- example "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile"
- example "A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them"
- example "Living space: planes that make room for each other and for the mouse"
