# lottiein: Lottie In
Shelf: Curves

A Lottie animation as curves: what After Effects, Figma and LottieFiles write, as .json or .lottie. It moves by itself, or you say where it is: with "play: by hand" the slider "at" goes through it, so a hover, a scroll or a spring can drive it. Wire the "click" of a Button or a Curve Hit into "time" and it plays from its start at every click. Pictures, text, masks, mattes and effects in the file are left out, and this node says which.

## In
- time (any): the seconds it has played: the "click" of a Button plays it from the start at every click. The clock when nothing is wired in
- every slider with a number, as "p:<name>"

## Out
- out (curves)

## Sliders (name = start value, range)
- src = "" (text): the address of a Lottie file, or choose a file
- play = "loop" (one of loop | once | back and forth | by hand): what it does at its end. "by hand": the slider "at" says where it is
- at = 0 (0 to 1) [only when play is by hand]: where in the animation: 0 is its start and 1 its end
- speed = 1 (0 to 20): 1 is as fast as it was made
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- size = 60 (0 to 400): height of the frame of the animation, in % of the canvas height
- from = 0 (0 to 1): where the part that plays starts: 0 is the start of the file
- to = 1 (0 to 1): where the part that plays ends: 1 is the end of the file
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000): the lowest it gets, in pixels, whatever the mask; its proportions stay
- max = 0 (0 to 4000): the highest it gets, in pixels, whatever the mask; its proportions stay. 0 is no limit
- fit = "fill" (one of fill | size): "fill" is as large as fits in the mask. "size" uses "size", in % of the height of the mask
