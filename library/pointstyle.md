# pointstyle: Point Style
Shelf: Points

Reads one number of every point and makes a look of it. "by" picks the number: "a", "b", "c" and "d" are the four numbers a point carries for itself, and "name" reads one of them by the name its writer gave it (a Point Buttons writes hover, on and press; a Point Attribute any name), "row" runs from 0 at the first point to 1 at the last, "random" is a chance per point, "age" is how far a point is in its life (in seconds when it lives for ever). "low" and "high" say which values count as 0 and 1; in between, the size, the colour, the turn, the place and the opacity of the point go from as they were to what the knobs say. Wire a picture into "drive", such as a Falloff or a Noise, and every point reads its number from there: that one wire takes the place of "by".

## In
- points (points): the points to change
- drive (mono) "mask": how far each point goes, read from a picture: a Falloff for a soft spot, a Noise for chance that flows. With a wire here "by" does nothing
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- readat = "home" (one of home | place): where a point reads "drive": at its home (where it was made), so a point that moves away also comes back, or at the place where it is now
- by = "a" (one of a | b | c | d | name | row | random | age): the number of the point that is read; "name" reads a number by the name its writer gave it
- name = "hover" (text): for "name": the name of the number, as the node that writes it calls it (a Point Buttons writes hover, on and press; a Point Attribute the name you type there)
- low = 0 (-10 to 10): this value leaves the point as it was
- high = 1 (-10 to 10): at this value the point is as the knobs below say
- beyond = "go on" (one of go on | stop): a number below "low" or above "high": "go on" lets the size, the turn and the depth go on in the same way, "stop" keeps them at the two ends. With "low" and "high" close together, "stop" makes a switch
- size = 1 (0 to 5): how many times as large (1 leaves the size)
- colour = [1,0.55,0.25] (a list of 3): the colour it goes to
- tint = 0 (0 to 1): how much of that colour it takes (0 leaves the colour)
- colourway = "blend" (one of blend | switch | fill): how it takes the colour. "blend" mixes the two, so a point half way has a colour between them. "switch" never mixes: a point takes "colour" whole once it is past half way (times "tint"), and keeps its own before that, so every point has a clean colour of the palette. "fill" leaves the colour of the point and fills its letter from below with it, as far as it is (times "tint"): a Render Type draws the rest of the letter in its colour "above". It writes a number "fill" on the point
- turn = 0 (-360 to 360): degrees it turns
- lift = 0 (-600 to 600): how far it comes towards you, in pixels (depth, for a Camera)
- movex = 0 (-4000 to 4000): how far it moves to the right, in pixels
- movey = 0 (-4000 to 4000): how far it moves down, in pixels
- unit = "pixels" (one of pixels | own size): what "lift", "movex" and "movey" counts in: pixels, or parts of the size of each point (100 is once its size; for the letters of a Text that is the size of the font), so it stays in proportion on every screen
- opacity = 1 (0 to 1): how opaque it becomes (1 leaves it, 0 is gone)

## Used in
- recipe "Letters one after another"
- recipe "Delay per letter on the mouse"
- recipe "Spin, then grow"
- recipe "Ripple from the click"
- recipe "Every third line the other way"
- recipe "Shapes that answer the mouse"
- recipe "A wall of words"
- recipe "A wall of words that sways"
- example "Any screen: a title that fills every format"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
- example "Threads that flow through a noise"
- example "Motion blur: points in a curl"
