# pointtracker: Point Tracker
Shelf: Input

Puts points on details of a picture and keeps them there. Click on the picture to place one, on something with a corner in it: a sticker, a window, a letter. Wire "pos" into a Shape or a Light and it sticks to the thing. "x", "y", "turn" and "scale" say how all points moved together since the start: into a Transform of the same names they carry a picture along, or hold the film still ("motion"). A point that is hidden for a moment goes along with the others and is found again with its own number. It runs on this computer and needs no download. While a film plays the track is provisional; press Track in its panel and it goes through the film once, so every picture is right and the track is kept in the project. Of a camera you can record a take.

## In
- source (color): the picture to look at: a Film In, a Camera In or anything else
- mask (mono): where it looks for points by itself ("choose" on "found")
- points (points): where the points begin, for "choose" on "wired in": a Point Pattern makes a grid that sticks to what is in the picture. One that is lost for good begins again at its place
- the sliders size, as "p:<name>"

## Out
- points (points)
- pos (vector)
- seen (value)
- x (value)
- y (value)
- turn (value)
- scale (value)
- picture (color)

## Sliders (name = start value, range)
- choose = "by hand" (one of by hand | found | wired in): "by hand": the places you click in the picture. "found": it looks for good details itself, and for new ones when some are gone. "wired in": it begins at the points in "points"
- places = "" (text): one place a line: x and y in % of the canvas, and the step of the timeline (60 a second) in which it is there. Click in the picture to add one, drag to move it, double-click to take it away
- many = 32 (1 to 256) [takes no wire]: how many points at most
- apart = 6 (1 to 50) [takes no wire]: the least distance between two of them, in % of the canvas height
- motion = "follow" (one of follow | hold still): for "x", "y", "turn" and "scale", on a Transform: "follow" moves a picture along with what is tracked, "hold still" moves the film the other way, so what is tracked stands still
- snap = "on" (one of on | off): a place you click goes to the strongest detail within a few pixels: that holds better than a bare spot
- match = 0.6 (0.2 to 0.98) [takes no wire]: how much a point has to look like it did at first. Higher lets go sooner, and never slides on to something else; lower holds longer
- smooth = 0 (0 to 1) [takes no wire]: takes the trembling out. Live it then lags a little behind; a saved track does not
- sync = "on" (one of on | off): for the output "picture": it waits for the tracker, so what you put on a detail lies exactly on it. "off" gives the newest picture, a moment ahead of the points (for a mirror or a game). In a render both are always of the same moment
- quality = "normal" (one of small | normal | large): how large the picture is that it looks at: 320, 640 or 960 pixels on its longest side. Larger is more exact and sees smaller things, and takes longer
- hold = 0.5 (0 to 10) [takes no wire]: how many seconds something that is lost stays before it fades
- fade = 0.3 (0 to 10) [takes no wire]: how many seconds it then takes to go: "seen" slides from 1 to 0
- which = 1 (1 to 256) [takes no wire]: which point "pos" and "seen" are about
- size = 4 (0 to 200): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of the points; it fades with "seen"

## Used in (1, the recipes and the smallest first)
- example "Point Tracker and Corner Pin: a poster that sticks to a wall that moves"
