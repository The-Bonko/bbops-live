# trackedlabels: Tracked Labels
Shelf: Recipes

Puts a box with words around everything a tracker found. Wire "points" of a Blob Tracker into it, and lay it over the film with a Blend. The words can hold what is known of each one: {id}, {x:0}, {y:0}, {width:0}, {height:0}, {area:0.0} (% of the picture), {speed:0} (pixels a second), {age:0.0} (seconds). Inside are a Shape copied by a Curve Duplicate and a Text: press I to see them, and "Make editable" to use a shape of your own.

## In
- points (points): the points of a Blob Tracker. Those of a Point Tracker have no size: they get words and no box
- every slider with a number, as "p:<name>", but letters

## Out
- out (color)

## Sliders (name = start value, range)
- say = "{id}\n{speed:0} px/s" (text): the words. What stands between { } is filled in for every one
- boxes = "line" (one of line | filled | off): a line around it, a filled block over it, or only the words
- side = "above its box" (one of on the point | above its box | below its box | in its corner): where the words stand
- line = 2 (0.5 to 60): how thick the line is, in pixels
- round = 0 (0 to 1): how round the corners of the box are
- colour = [0.87,1,0.46] (a list of 3): the colour of the boxes
- ink = [1,1,1] (a list of 3): the colour of the words
- letters = 2.6 (0.5 to 30) [takes no wire]: the size of the words, in % of the canvas height
- font = "ui-monospace, Consolas, monospace" (text): a font family as in CSS

## Presets
- Security camera: {}
- Blocks: {"boxes":"filled","side":"on the point","letters":6}
- Only words: {"boxes":"off","side":"on the point"}
- Name tags: {"side":"below its box","round":0.4,"line":4,"letters":3.5}

## Used in (1, the recipes and the smallest first)
- example "Tracked Labels: a note on everything that moves"
