# pointdelay: Point Delay
Shelf: Points

Every point comes out as it was a moment before: the first as it is now, the next "step" milliseconds later, the one after that twice as late, and so on. Whatever moves the points before this node then runs through them as a wave: a Point Style with the mouse as its drive, a Stagger, a simulation. "order" says who is first, with the words of a Stagger; wire the "pressed at" of a Pointer into "place" with "order: from a place" and the wave starts where you click. "follow: spring" lets every point go after that place on a spring of its own, so it shoots past and swings back. It remembers about 2.1 seconds, for at most 4096 points: letters and copies, not a cloud of dust.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points that follow themselves: the letters of a Text after a Point Style, copies, the points of a block
- picture (mono): for "order: from a picture": where it is dark a point is first, where it is 1 last
- place (vector): for "order: from a place": that place, 0 to 1 over the canvas, as the "pos" or the "pressed at" of a Pointer gives it. It takes the place of px and py
- every slider with a number, as "p:<name>", but runup

## Out
- out (points)

## Sliders (name = start value, range)
- step = 80 (0 to 1000): how many milliseconds each next point is later than the one before it
- order = "forward" (one of forward | backward | centre | edges | random | from a place | in a direction | from a picture): who is first: the first point (a Point Sort in front of this node says which one that is), the last, the middle one, the two ends, by chance, the points near a place, the points on one side, or the points where a picture is dark
- together = "each point" (one of each point | word | line | name): which points are late together: none, the letters of a word or of a line of a Text, or the points with the same number under a name
- group = "id" (text): for "together: name": the name of the number, which counts 0, 1, 2 and so on
- groups = 8 (1 to 1000): for "together: name": how many groups there are. The words and lines of a Text are counted by themselves
- seed = 1 (0 to 99): another seed: another order for "random", another character for every point with "vary"
- px = 50 (0 to 100): for "from a place": the place, in % of the canvas width
- py = 50 (0 to 100): for "from a place": the place, in % of the canvas height
- reach = 80 (1 to 400): for "from a place": how far away the last ones are, in % of the canvas height
- direction = 0 (-180 to 180) [only when order is in a direction]: for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom
- follow = "exact" (one of exact | spring): "exact": each point is just where it was. "spring": each point goes after that place on a spring, so it shoots past and swings back
- time = 0.4 (0.05 to 5): for "spring": about how many seconds a point takes to get there
- bounce = 0.5 (0 to 1): for "spring": 0 arrives without swinging, 1 swings for a long time
- runup = 0 (0 to 3) [takes no wire] [only when follow is spring]: for "spring": a run-up. A point first goes a little the other way before it leaves, as a jumper bends the knees: 0 is none, 1 is about half its size
- speed = "as it came" (one of as it came | of the spring) [only when follow is spring]: for "spring": the speed the points carry on. "of the spring" is how fast each one flies now, for a Render Type with "squash" or for streaks behind it
- vary = 0 (0 to 1): how much every point has a character of its own: its own tempo, its own start (and its own spring), the same every time for the same "seed"

## Used in
- recipe "Delay per letter on the mouse"
- example "Point Switch: a headline that sets itself anew on every tap"
