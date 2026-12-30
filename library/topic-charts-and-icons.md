# Charts and icons

## Recipes (small graphs to begin from)
- "Type around a cylinder": The picture of the Text lies on a sheet of points rolled into a drum (Point Pattern on "cylinder"), and a Transform turns it round.
- "Type on a ribbon in space": The same drum of points wound three times (Point Pattern on "cylinder", "wind" 3) is a ribbon that rises; the Text runs along it, with a plain back, …
- "Letters on a helix in space": A Point Pattern on "helix" gives points in space, and the letters of the Text stand on them (its points go into "type" of the Render Type).
- "Real letters round a drum": One point for every letter round a drum (Point Pattern on "cylinder", one row), and the Render Type on "lies: in its plane": every letter lies on …
- "Lines on their time": The Table holds the lines with the second each one starts at.
- "Words around a blob": The Trace draws a closed line around everything in the picture that is brighter than "level": here a slow Noise, but a person cut out of a film or a …
- "Words along a shape that you pull": Every line of the Text goes round a shape of its own.
- "A slow ring of glowing points in 3D": A Pattern "cylinder" of one row and no height is a ring of points in 3D.
- "The next text at every click": The Counter counts the clicks, and the Text says that row of the Table.
- "A game round": The Director has three states: space goes from start to play, 20 seconds later it is the end, and space at the end starts everything again (Restart: …
- "The camera follows and shakes": The ball is steered and the Transform zooms in 1.6 times; the Time Filters glide after it on a spring and the Math keeps the view inside the room …

## Nodes (inputs -> outputs)
- text: Text (data, a, b, c, d -> out mono, ink color, points points). Real text on the canvas: drawn by the browser, so sharp at every size.
- transform: Transform (source, mask -> out as its input). Moves, turns and scales the input around the middle of the canvas.
- svgin: SVG In (nothing -> out curves). An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing.
- lottiein: Lottie In (time -> out curves). A Lottie animation as curves: what After Effects, Figma and LottieFiles write, as .json or .lottie.
- curvestyle: Curve Style (curves -> out curves). How curves are painted: a fill, a line along them, or both.
- curveduplicate: Curve Duplicate (curves, along, points -> out curves). Copies curves in a grid, a ring, a line, or along another curve.
- curvehit: Curve Hit (curves -> out curves, hover value, down value, click value, which value, chosen value). Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map.
- curvetrim: Curve Trim (curves, points -> out curves). Keeps a part of every path, measured along its length: wire an Oscillator into "end" and a line draws itself.
- curvemorph: Curve Morph (a, b -> out curves). Turns the curves of a into those of b, with their colours and lines.
- rasterize: Rasterize (curves -> out color, mask mono, distance mono). Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
- pointstocurves: Points to Curves (points -> out curves). Draws lines between points, as curves: a line through them in row order, a line for every path of a Curves to Points, pairs, or a web in which every …
- draw: Draw (nothing -> out curves). Curves you draw yourself.
- table: Table (nothing -> points points, axis points). Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- linkfocus: Link Focus (points, links, at, pick -> out points). Says for every point how near it is, along the links, to the point that is pointed at, as a number under the name "focus": 1 for that point itself, …
- director: Director (a, b, c, d, e, f, g, h -> state value, age value, on0 value, on1 value, on2 value, on3 value, on4 value, on5 value, on6 value, on7 value). Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke …
- comp: Comp (nothing -> out color, mask mono). Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- barchart: Bar Chart (nothing -> out color, points points). Numbers as bars, sharp at every size, with a name under each and its number on top.
- linechart: Line Chart (nothing -> out color, points points). Numbers as a line, sharp at every size, with a dot, a name and its number at each.
- ringchart: Ring Chart (nothing -> out color, points points). Numbers as parts of a ring, sharp at every size, each with its name beside it.

## Examples (larger; the nodes in them)
- "Rubber: rings of words that you pull open": text, shape, curveduplicate, textoncurve, elastic, rendertype, colour, rampgen, mix
- "Feedback in a block: a square that repeats itself into a tunnel": time, math, shape, blockbegin, transform, mix, blockend, rampgen
- "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece": svgin, lfo, curvetransform, curvehit, rasterize
- "Point Tracker and Corner Pin: a poster that sticks to a wall that moves": tiles, ramp, cornerpin, lfo, transform, pointtracker, text, colour, blend
- "Charts: a poster with one big number, and the week in bars beside it": time, math, text, barchart, blend
- "Curve Hit: a bell on a sign that feels the pointer, and rings": svgin, curvestyle, curvehit, lfo, math, curvetransform, rasterize, toggle, follow
- "A slit-scan in space: a block of moments, cut at a slant": gradient, text, lfo, transform, blend, timevolume, volumesurface, cameraview, lightsrc
- "Director: hover and click the button, it opens and springs back (a small state machine)": shape, button, director, follow, colour, mix, text, blend
- "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score": controls, shape, button, counter, eventout, pagein, math, director, value
- "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays": pointer, director, brush, shape, fieldmeasure, math, event, restart, pagein
- "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops": shape, scatter, pointsbegin, pointer, pointhits, pointsend, renderpoints, playsound, director
- "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit": controls, shape, scatter, pointsbegin, pointhits, pointsend, renderpoints, counter, director
- "A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them": layout, comp, director, text, colour, blend
- "Drawn line: words that run along a line drawn with the pen": draw, text, textoncurve, rendertype
- "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map": table, text, pattern, links, view, pointer, linkfocus, transform, pointstyle
- "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text": text, blur, heighttonormal, noise, math, remap, transform, ramp, blend
- "Make it tile: a noise that does not repeat, faded into itself along its seams and laid three times across": noise, transform, ramp
- "Type drum: a band of words that turns in space": text, pattern, lfo, transform, cameraview, rendersheet, subin
- "Type rays: words that stream out from the middle": shape, curveduplicate, text, textoncurve, rendertype, subin
