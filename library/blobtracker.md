# blobtracker: Blob Tracker
Shelf: Input

Finds things in a picture and gives every one a point in its middle, with its own number and the size of its box: what is bright, dark, of a colour, or what moves. Wire "points" into "data" of a Text for words that go along ("{id}", "{area:0.0}", "{speed:0}"), into a Curve Duplicate on "their size" for boxes, or into Render Points. Two that pass each other keep their numbers, and one that is away for a moment gets its own back. It runs on this computer and needs no download. While a film plays the track is provisional; press Track in its panel and it goes through the film once, so every picture is right and the track is kept in the project. Of a camera you can record a take.

## In
- source (color): the picture to look at: a Film In, a Camera In or anything else
- mask (mono): where it looks: what lies outside it is no blob
- the sliders size, as "p:<name>"

## Out
- points (points)
- pos (vector)
- seen (value)
- count (value)
- picture (color)

## Sliders (name = start value, range)
- looks = "what moves" (one of bright | dark | a colour | what moves): what counts as something. "what moves" learns what the picture mostly looks like and finds what differs from it: for a camera that stands still
- pick = [1,0.2,0.1] (a list of 3): the colour to look for
- threshold = 0.25 (0 to 1) [takes no wire]: how bright, dark, near the colour or different it has to be. Lower finds more. For "bright" and "dark" 0.5 is the middle
- learn = 4 (0.1 to 120) [takes no wire]: how many seconds until something that stands still is a part of the background
- many = 8 (1 to 256) [takes no wire]: how many at most; the largest go first, but one that has a number keeps it
- smallest = 6 (0 to 100) [takes no wire]: the size something has at least, in % of the canvas height (the side of a square as large as it is)
- largest = 100 (0 to 200) [takes no wire]: the size it has at most, in % of the canvas height
- join = 3 (0 to 50) [takes no wire]: parts nearer to each other than this are one thing, in % of the canvas height: a person in pieces becomes a person
- reach = 12 (1 to 100) [takes no wire]: how far something can go from one picture to the next and still be the same, in % of the canvas height
- smooth = 0.3 (0 to 1) [takes no wire]: keeps the boxes calm: what stands still comes to rest, and what moves fast hardly lags behind
- sync = "on" (one of on | off): for the output "picture": it waits for the tracker, so what you put on a detail lies exactly on it. "off" gives the newest picture, a moment ahead of the points (for a mirror or a game). In a render both are always of the same moment
- quality = "normal" (one of small | normal | large): how large the picture is that it looks at: 320, 640 or 960 pixels on its longest side. Larger is more exact and sees smaller things, and takes longer
- hold = 0.5 (0 to 10) [takes no wire]: how many seconds something that is lost stays before it fades
- fade = 0.3 (0 to 10) [takes no wire]: how many seconds it then takes to go: "seen" slides from 1 to 0
- which = 1 (1 to 256) [takes no wire]: which blob "pos" and "seen" are about
- size = 4 (0 to 200): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of the points; it fades with "seen"

## Used in (1, the recipes and the smallest first)
- example "Tracked Labels: a note on everything that moves"
