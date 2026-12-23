# Text

## Recipes (small graphs to begin from)
- "Letters that drift apart": Every letter is a point, and a stream in space carries it away.
- "Letters one after another": The Stagger gives every letter its own moment; the Point Style says where it comes from.
- "Delay per letter on the mouse": The Point Style moves all letters with the mouse; the Point Delay makes each next letter 70 ms later, on a spring, so the word follows like a tail.
- "Spin, then grow": The Stagger gives every letter its own time, with a character of its own ("vary").
- "Ripple from the click": A click starts the Stagger, and "pressed at" of the Pointer is the place it starts from: the letters near it go first, the wave runs out from there …
- "Every third line the other way": The Point Attribute gives every third line -1 and the others 1, under the name "dir".
- "Solid letters in 3D": The Extrude gives the letters a thickness, a Camera looks at them from the side and a lamp lights them.
- "A bottle from its outline": Two flat shapes joined make the outline of a bottle.
- "Lines on their time": The Table holds the lines with the second each one starts at.
- "Words around a blob": The Trace draws a closed line around everything in the picture that is brighter than "level": here a slow Noise, but a person cut out of a film or a …
- "Lines from behind their edge": Every line comes up from below and is only seen inside its own line, as from behind an edge: "clip" of the Render Type is on "line".
- "Letters that melt together": The letters come in from apart, one after another.
- "Words that glitch apart": A Stagger in random order, with "together" on word, gives every word a moment of its own.
- "Words along a shape that you pull": Every line of the Text goes round a shape of its own.
- "Foil balloon letters": A word blown up as foil balloons, with folds along the seam.
- "A splat capture that turns into another": Two Splat In: a wave of the Stagger takes every splat of the first to its row in the second, and the Render Points draws them sorted, back to front.
- "Letters on cords": Every letter hangs on a cord and swings in the wind.
- "Letters pushed by the mouse": Every letter is a point, and the Effector moves it away from the Pointer.
- "A wall of words": Rows of words, each word a point, so each can get its own size and glow: here by chance.
- "A wall of words that sways": The rows slide to and fro, the lower ones further than the upper ones, as rows at different depths.

## Nodes (inputs -> outputs)
- text: Text (data, a, b, c, d -> out mono, ink color, points points). Real text on the canvas: drawn by the browser, so sharp at every size.
- trace: Trace (source -> out curves). The outlines in a picture, as curves: everything brighter than "level" gets a closed line around it, holes too.
- edgepoints: Points on Edge (source -> out points). Puts points on the edge of a picture: where it crosses "level" (the outline of a Shape, of letters, a contour line of a Noise).
- pointstyle: Point Style (points, drive -> out points). Reads one number of every point and makes a look of it.
- pointblend: Point Blend (points, target, mask -> out points). Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn.
- rendertype: Render Type (points, type, move -> out color, mask mono). Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- gridroute: Grid Route (starts, targets, walls -> out curves). Finds a way over a grid for every point, from its start to its target, in straight lines and without ever touching: a cell belongs to one point at a …
- piecepoints: Piece Points (points -> out points). One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at the end of …
- pointsort: Point Sort (points -> out points). Puts the points in another order.
- pointmatch: Point Match (points, who -> out points). Says who goes where.
- followcurve: Follow Curve (points, curves, time -> out points). Takes every point along a curve: the first point along the first path, the second along the second.
- textoncurve: Text on Curve (points, curves -> out points). Sets the lines of a Text along curves: the first line along the first path, the second along the second, turned with the curve.
- stagger: Stagger (points, time, picture, place -> out points). Gives every point its own moment: one after another they go from 0 to 1.
- pointdelay: Point Delay (points, picture, place -> out points). Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as late, and …
- phases: Phases (points, time -> out points, p1 value, p2 value, p3 value, p4 value). One time becomes a few movements after each other.
- pointmeasure: Point Measure (points -> middle vector, low vector, high vector, width value, height value, count value). Where a set of points is, as numbers: the box around them ("low" is its left top corner, "high" the right bottom one, "middle" its middle, all three …
- cues: Cues (points, time -> row value, since value, progress value, on value). Says which of a set of points is "now", by a time in seconds that each of them carries: the lines of a song, the captions of a film, the steps of a …
- pointarrange: Point Arrange (points -> out points). Puts the points in another arrangement: in steps from the first to the last, scattered by chance, larger, turned or in a colour.
- letterswap: Letter Swap (points -> out points). Now and then a letter shows another letter for a moment.
- extrude: Extrude (distance -> out volume). Gives a flat shape a thickness, or turns it around as on a lathe ("as"): it becomes a solid, as a volume.
- letterwalk: Letter Walk (points, target, walls, time -> out points). Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching.
- hangingletters: Hanging Letters (points, push -> out color, points points). Hangs every letter of a Text on a cord.
- balloon: Balloon (shape, picture, gust, volume, camera, pos, press -> out color, points points, depth mono). Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape".

## Examples (larger; the nodes in them)
- "Rubber: rings of words that you pull open": text, shape, curveduplicate, textoncurve, elastic, rendertype, colour, rampgen, mix
- "Weathering: iron letters that rust while you look": text, extrude, shape3d, cameraview, weathering
- "Damage: painted letters with broken edges": text, extrude, pointer, volumedamage, shape3d, volumecombine, cameraview, volumesurface, lightsrc
- "Deform: a word that is wrung, slowly": text, extrude, volumedeform, shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade
- "Any screen: a title that fills every format": text, stagger, pointstyle, rendertype
- "Kinetic type: three arrangements of one word, without keys": text, stagger, pointarrange, rendertype, renderpoints, cursor, trail, key, kernel
- "Stretch and squeeze: a width for every letter": text, pointattribute, rampgen, stagger, lfo, rendertype
- "Type your name: letters that fill the screen": text, stagger, rendertype
- "Countdown: digits that stretch on every tick": time, math, text, stagger, rendertype
- "Letters as foil balloons: pull at them": text, lfo, balloon
- "Letters on cords, heavy and swinging": text, pointer, hangingletters
- "LOUDER: rows of type that swell with the music": audioin, text, pointattribute, rampgen, kernel, rendertype
- "Lava lamp: a word in goop": text, extrude, pattern, pointnoise, pointstovolume, volumecombine, volumedeform, cameraview, studiolook
- "Coral: it grows out of a letter": text, extrude, volumegrow, cameraview, studiolook
- "Reaction: two substances that grow shells inside shells": shape3d, text, extrude, blockbegin, volumeblur, math, remap, blockend, volumedistance
- "Meltdown: a word runs out into a puddle": text, extrude, shape3d, volumegrow, volumecombine, cameraview, studiolook
- "Splats: a capture that becomes a word": splatin, stagger, pointblend, cameraview, renderpoints
- "Squeeze: balloon letters that swell and press each other out of shape": text, lfo, balloon
- "Heap: balloon letters that fall and lie on each other": text, balloon
