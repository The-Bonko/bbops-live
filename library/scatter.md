# scatter: Scatter
Shelf: Points

Spreads points at random where the mask is: many where it is 1, none where it is 0. Without a mask they fall over the whole canvas. Every point tries a few places; one that finds none is left out, so a small mask gives fewer points than "count".

## In
- mask (mono): where points may fall: a Shape, the letters of a Text, a Noise
- every slider with a number, as "p:<name>", but count

## Out
- out (points)

## Sliders (name = start value, range)
- count = 3000 (1 to 1048576) [takes no wire]: how many points try to find a place
- size = 2 (0.5 to 100): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of every point
- seed = 1 (0 to 99): another seed, other places
- depth = 0 (0 to 400): spreads them in depth too, in % of the canvas height, half in front of the canvas and half behind it: the letters of a Text become solid letters of points

## Used in (13, the recipes and the smallest first)
- recipe "Text made of dust"
- recipe "A picture in dots"
- recipe "Wandering spots"
- example "Letters packed with circles that just touch"
- example "Poured photo: a photo of a heron as a thick sheet of liquid that stands on the floor, sags and spreads out, the picture stretching and folding with it, on lavender"
- example "Marbles: seven hundred balls of glass on the points of a Scatter, each one exact"
- example "Marbled pour: a word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer"
- example "Routes: the shortest ways over the hills"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- and 1 more
