# Motion

## Recipes (small graphs to begin from)
- "Delay per letter on the mouse": The Point Style moves all letters with the mouse; the Point Delay makes each next letter 70 ms later, on a spring, so the word follows like a tail.
- "Spin, then grow": The Stagger gives every letter its own time, with a character of its own ("vary").
- "Every third line the other way": The Point Attribute gives every third line -1 and the others 1, under the name "dir".
- "Rings of tiles": A Tile Pattern on "polar": rings around the middle, each cut in wedges.
- "A skeleton of light": The Body Tracker gives your joints as points in the order of the lines of a body, and a Render Lines draws them.
- "A trail behind the mouse": A dot at the Pointer, and a Trail that remembers where it was.
- "Something that breathes": An Oscillator drives the size of a Shape.
- "Tiles that turn over": A picture lies on the tiles of a Tile Pattern.
- "Hair that swings": Every point of the ball is a lock of hair.
- "Gears that turn": Two Shapes with 18 and 12 teeth.
- "A countdown": "moment" of the Time is when it is zero: a time such as 18:00, or a day and a time.
- "A number in a text": The number on the wire stands where the text says {a}.

## Nodes (inputs -> outputs)
- time: Time (nothing -> out value, day value, left value). Seconds since the start.
- lfo: Oscillator (time -> out value). A number that goes up and down between "min" and "max", again and again.
- envelope: Envelope (age -> out value). Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- keys: Keys (time -> out value). A number that follows keys, as a node: one animation for as many sliders as you like.
- modulate: Modulate (value -> out value). A number that moves by a rule, between "from" and "to": choose what it listens to (the clock, a click, the pointer, the sound, the wheel, any …
- conductor: Conductor (time -> out value). One place for the movement and the main sliders of a piece.
- celltransform: Cell Transform (source, cells, amount, back, mask -> out color, normal color, side mono). Lays a picture on the cells of a pattern and moves every cell by itself: it shifts, turns, shrinks, fades or tips over like a card with a thickness …
- curvetrim: Curve Trim (curves, points -> out curves). Keeps a part of every path, measured along its length: wire an Oscillator into "end" and a line draws itself.
- curvemorph: Curve Morph (a, b -> out curves). Turns the curves of a into those of b, with their colours and lines.
- pointvalue: Point Value (nothing -> out value). Gives a number of the point a picture is drawn at, so every copy can be another shape.
- pointblend: Point Blend (points, target, mask -> out points). Goes from one set of points to another, point 1 to point 1: their place, and their size, colour and turn.
- gridroute: Grid Route (starts, targets, walls -> out curves). Finds a way over a grid for every point, from its start to its target, in straight lines and without ever touching: a cell belongs to one point at a …
- holdtogether: Hold Together (points, shape, volume, mask, links -> out points, hangs value). Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair …
- strangeattractor: Strange Attractor (points, mask -> out points). Lets points fly along one tangled orbit, between Points Begin and Points End: every point takes its speed from where it is, by three short formulas, …
- pointtrail: Point Trail (points -> out points). Draws the way a point has come: behind every point it puts a row of points on the places where it was, as far back as "seconds".
- followcurve: Follow Curve (points, curves, time -> out points). Takes every point along a curve: the first point along the first path, the second along the second.
- stagger: Stagger (points, time, picture, place -> out points). Gives every point its own moment: one after another they go from 0 to 1.
- pointdelay: Point Delay (points, picture, place -> out points). Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as late, and …
- phases: Phases (points, time -> out points, p1 value, p2 value, p3 value, p4 value). One time becomes a few movements after each other.
- trail: Trail (source, flow, drive, mask -> out as its input). Remembers what came in and lets it fade.
- timefilter: Time Filter (source, hold, mask -> out as its input). Smooths a picture or a number over time: every place follows what comes in with a delay.
- accumulate: Accumulate (source, reset -> out value). Adds up the number at "source" over time: 90 at the source is 90 more after every second.
- drag: Drag (area -> x value, y value, held value, tap value, speed value). A number you move by hand: dragging moves "x" and "y" as far as the pointer moves (times "gain"), letting go throws it on, and it slows down over …
- scenes: Scenes (scene0, scene1, scene2, scene3, scene4, scene5, scene6, scene7, pattern -> out color, now value, age0 value, age1 value, age2 value, age3 value, age4 value, age5 value, age6 value, age7 value). Shows one scene out of up to 8 and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene.
- director: Director (a, b, c, d, e, f, g, h -> state value, age value, on0 value, on1 value, on2 value, on3 value, on4 value, on5 value, on6 value, on7 value). Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke …
- blendspace: Blend Space (pos -> state value, w0 value, w1 value, w2 value, w3 value, w4 value, w5 value, w6 value, w7 value, n0 value, n1 value, n2 value, n3 value). States as points on a plane, and where "pos" is, a weight for each: together always 1.
- comp: Comp (nothing -> out color, mask mono). Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- letterwalk: Letter Walk (points, target, walls, time -> out points). Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching.
- hair: Hair (points, volume, camera, push, around -> out color, points points, depth mono). Grows hair out of points, lets it swing and lights it.
- hangingletters: Hanging Letters (points, push -> out color, points points). Hangs every letter of a Text on a cord.
- cloth: Cloth (picture, gust, volume, camera, pos, press, around -> out color, points points, hangs value, depth mono). A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and pull.
- balloon: Balloon (shape, picture, gust, volume, camera, pos, press -> out color, points points, depth mono). Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape".
- shapecloner: Shape Cloner (falloff, shape, time, camera -> out color, points points). Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time.

## Examples (larger; the nodes in them)
- "Menu: a bar that goes to three scenes": menu, scenes, box, blend, colour, shape, mix
- "Feedback in a block: a square that repeats itself into a tunnel": time, math, shape, blockbegin, transform, mix, blockend, rampgen
- "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches": time, math, text, switch, pattern, shape, pointcode, rampgen, livingpaint
- "Kinetic type: three arrangements of one word, without keys": text, stagger, pointarrange, rendertype, renderpoints, cursor, trail, key, kernel
- "Stretch and squeeze: a width for every letter": text, pointattribute, rampgen, stagger, lfo, rendertype
- "Blend Space: one word between five styles, with a block that is a joystick": pointer, layout, follow, blendspace, text, rendertype, shape, colour, mix
- "Blend Space: one ring between five materials": pointer, blendspace, colour, shape3d, volumesurface, cameraview, lightsrc, shade, blend
- "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile": pointer, blendspace, comp, tiles, scenes
- "Charts: a poster with one big number, and the week in bars beside it": time, math, text, barchart, blend
- "Countdown: digits that stretch on every tick": time, math, text, stagger, rendertype
- "Letters as foil balloons: pull at them": text, lfo, balloon
- "Hair that swings, and the mouse combs it": lfo, pointer, pattern, shape3d, hair, kernel, lens
- "Veins: points that follow their own trail into veins": pattern, pointsbegin, pointcode, pointsend, pointfield, trail, rampgen
- "Point Switch: a headline that sets itself anew on every tap": text, pointer, counter, pointswitch, pointdelay, rendertype, colour, blend
- "Tiles: a wall that turns over into another picture": colour, shape, mix, stripes, pointer, time, math, hold, tiles
- "Squeeze: balloon letters that swell and press each other out of shape": text, lfo, balloon
- "Cache: two galaxies, worked out once": cachein, time, cameraview, renderpoints, colour, math
- "Type bands: lines of words that swell one after another": text, stagger, lfo, rendertype, subin
