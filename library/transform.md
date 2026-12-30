# transform: Transform
Shelf: Filter

Moves, turns and scales the input around the middle of the canvas. A volume (a Shape 3D, an Extrude, a Mesh In) too: then it moves, turns and scales it in space, around the middle of the canvas, and has "z", "spin" and "tilt" besides. And Points: every point goes along, with its home, its speed and its turn, and "z", "spin" and "tilt" move and turn them in space (a tilt of 90 lays a flat grid down on the floor). And curves (an SVG In, a Draw): they stay lines, so nothing gets soft, and "around" says which middle they turn around (Curve Transform).

## In
- source (any): what to move
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>", but seam

## Out
- out (as its input)

## Sliders (name = start value, range)
- x = 0 (-100 to 100): move, in % of the canvas width
- y = 0 (-100 to 100): move, in % of the canvas height
- turn = 0 (-3600 to 3600): degrees. A volume: in the plane of the canvas
- scale = 1 (0.05 to 5): 2 is twice as large
- stretch = 1 (0.05 to 5): how much taller than wide, on top of "scale", up and down on the canvas: 2 makes it twice as high and no wider, 0.5 half as high. A view of points that fills a tall screen, a squash before a bounce
- z = 0 (-400 to 400): a volume or points: move towards you (above 0) or away, in % of the canvas height
- spin = 0 (-180 to 180): a volume or points: turn around the upright axis, in degrees
- tilt = 0 (-180 to 180): a volume or points: tilt forwards or backwards, in degrees
- motion = "keys" (one of keys | always): a volume: how a Point Collide, a Point Force, a Smoke 3D or a Fluid 3D knows how fast this Transform moves it, so a wall that moves pushes and drags what it meets. "keys": only while keys on its sliders move it. "always": also while you drag it by hand or a wire drives it (a Drive, an Oscillator, a Pointer): from where it was one step ago
- around = "canvas" (one of canvas | all | each shape): curves: the middle they turn and scale around: that of the canvas, of everything together, or each shape its own
- edges = "hold" (one of hold | wrap | seamless): what comes in where the input is moved away: "hold" repeats its edge, "wrap" brings in what went out at the other side, so a pattern that tiles is moved and turned without a seam (Safe Transform). "seamless" also hides the seams of a picture that does not tile, by fading it into itself half a canvas further on (Make It Tile): a texture of your own that repeats
- seam = 0.2 (0.02 to 0.5) [takes no wire] [only when edges is seamless]: "seamless": how wide the fade along each seam is, as a part of the canvas: wider hides more, and blurs more of the picture into itself

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"motion":"always"}

## Used in
- recipe "Type around a cylinder"
- recipe "Type on a ribbon in space"
- recipe "Letters on a helix in space"
- recipe "Real letters round a drum"
- recipe "A slow ring of glowing points in 3D"
- recipe "The camera follows and shakes"
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Point Tracker and Corner Pin: a poster that sticks to a wall that moves"
- example "A slit-scan in space: a block of moments, cut at a slant"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text"
