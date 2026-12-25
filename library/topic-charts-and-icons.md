# Charts and icons

## Recipes (small graphs to begin from)
- "Lines on their time": The Table holds the lines with the second each one starts at.
- "Words around a blob": The Trace draws a closed line around everything in the picture that is brighter than "level": here a slow Noise, but a person cut out of a film or a …
- "Words along a shape that you pull": Every line of the Text goes round a shape of its own.
- "The next text at every click": The Counter counts the clicks, and the Text says that row of the Table.

## Nodes (inputs -> outputs)
- text: Text (data, a, b, c, d -> out mono, ink color, points points). Real text on the canvas: drawn by the browser, so sharp at every size.
- svgin: SVG In (nothing -> out curves). An SVG file as curves, with its own fills and lines: a logo, an icon, a drawing.
- lottiein: Lottie In (time -> out curves). A Lottie animation as curves: what After Effects, Figma and LottieFiles write, as .json or .lottie.
- curvestyle: Curve Style (curves -> out curves). How curves are painted: a fill, a line along them, or both.
- curvetransform: Curve Transform (curves -> out curves). Moves, turns and scales curves.
- curveduplicate: Curve Duplicate (curves, along, points -> out curves). Copies curves in a grid, a ring, a line, or along another curve.
- curvehit: Curve Hit (curves -> out curves, hover value, down value, click value, which value, chosen value). Curves that feel the pointer: the bars of a chart, the icons of a menu, a line on a map.
- curvetrim: Curve Trim (curves, points -> out curves). Keeps a part of every path, measured along its length: wire an Oscillator into "end" and a line draws itself.
- curvemorph: Curve Morph (a, b -> out curves). Turns the curves of a into those of b, with their colours and lines.
- rasterize: Rasterize (curves -> out color, mask mono, distance mono). Draws curves as a picture, at the full sharpness of the canvas or of the render: from here on every other node works on them.
- pointstocurves: Points to Curves (points -> out curves). Draws lines between points, as curves: a line through them in row order, a line for every path of a Curves to Points, pairs, or a web in which every …
- table: Table (nothing -> points points, axis points). Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- director: Director (a, b, c, d, e, f, g, h -> state value, age value, on0 value, on1 value, on2 value, on3 value, on4 value, on5 value, on6 value, on7 value). Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as "home > smoke …
- comp: Comp (nothing -> out color, mask mono). Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- barchart: Bar Chart (nothing -> out color, points points). Numbers as bars, sharp at every size, with a name under each and its number on top.
- linechart: Line Chart (nothing -> out color, points points). Numbers as a line, sharp at every size, with a dot, a name and its number at each.
- ringchart: Ring Chart (nothing -> out color, points points). Numbers as parts of a ring, sharp at every size, each with its name beside it.

## Examples (larger; the nodes in them)
- "Rubber: rings of words that you pull open": text, shape, curveduplicate, textoncurve, elastic, rendertype, colour, rampgen, mix
- "Curves: a word of circles and bars from an SVG file, that answers the pointer piece by piece": svgin, lfo, curvetransform, curvehit, rasterize
- "Charts: a poster with one big number, and the week in bars beside it": time, math, text, barchart, blend
- "Curve Hit: a bell on a sign that feels the pointer, and rings": svgin, curvestyle, curvehit, lfo, math, curvetransform, rasterize, toggle, follow
- "Type rays: words that stream out from the middle": shape, curveduplicate, text, textoncurve, rendertype, subin
