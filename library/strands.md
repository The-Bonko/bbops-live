# strands: Strands
Shelf: Points

Grows a strand out of every point: a row of points that starts along the way the point faces and bends with a noise in space, a direction you wire in, and gravity. Show it with Render Lines, which draws every strand as a line. "stiff" says how it takes them: 0 is a pure flow line that goes where the field goes, 1 is a wire that hardly bends, and hair is in between. Wire a volume into "volume" and the strands lie over it. It has no memory, so it can be scrubbed; for hair that swings put it in front of a Points block with a Hold Together. Every point carries "path" (which strand) and "along" (0 at the root, 1 at the tip) for a Point Style or a Ramp.

## In
- points (points): the roots: every point is a strand, with the colour of the point. A sphere or a Point Normal says which way they stand
- direction (vector): a direction (x, y) per place that bends the strands, for example the "flow" of a Noise or one that points away from the mouse; scaled by "strength"
- volume (volume): a shape the strands stay out of: a Shape 3D, an Extrude. They lie over it
- mask (mono): how long a strand is, read at its root: 1 is all of "length", 0 is none
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- points = "16" (one of 8 | 16 | 32 | 64): how many points a strand has: more bend finer and cost as much more. All strands together have at most 1048576
- length = 160 (0 to 4000): how long a strand is, in pixels
- vary = 0.3 (0 to 1): how much shorter some strands are: 0 gives all the same length
- grow = 1 (0 to 1): how much of a strand is there: 0 is nothing, 1 is all of it. Give it keys and they grow
- stiff = 0.4 (0 to 1): how well a strand keeps the way it came out: 0 goes where the field goes at once (flow lines), 1 hardly bends
- droop = 0.4 (-4 to 4): how hard gravity bends it down; below 0 it rises
- messy = 0.1 (0 to 1): how far every strand starts out of line, each its own way
- strength = 1 (-10 to 10): for "direction": how hard a direction of length 1 bends them
- margin = 0 (-50 to 200): for "volume": how far they stay from it, in pixels
- size = 1 (0 to 100): how thick a strand is: the radius of its points, in pixels
- seed = 1 (0 to 99): another seed, other lengths and another mess
- noise = "curl" (one of off | curl | turbulent | vortex | warped curl): a noise in space that bends them: "curl" swirls, "turbulent" draws them together into locks, "vortex" is separate eddies with calm between them, "warped curl" is folded streams
- push = 0.6 (0 to 10): how hard the noise bends them, against "strength" and "droop"
- nscale = 220 (5 to 4000): the size of the swirls, in pixels
- nspeed = 0.3 (0 to 5): how fast the pattern changes (0 stands still)
- nlayers = "2" (one of 1 | 2 | 3 | 4 | 5): how many layers of finer swirls are added, each half as large and half as strong; every layer costs as much again
- nwarp = 1 (0 to 4): for "warped curl": how far the streams are folded
- nstretch = 1 (0.1 to 20): draws the pattern out along "angle": 4 is four times as long
- nangle = 0 (-180 to 180): for "stretch": which way, in degrees (0 is sideways, 90 is down)
- nevolve = "morph" (one of morph | flow): how it changes in time: "morph" becomes another pattern, "flow" turns its swirls where they are
- nseed = 1 (0 to 99): another seed is another pattern
- web = 0 (0 to 131072): how many strands there are at most on the Web target (a phone): a part of the roots then, spread evenly over all of them, and thicker. 0 is no limit

## Used in (2, the recipes and the smallest first)
- recipe "Lines that flow"
- example "Threads that flow through a noise"
