# renderlines: Render Lines
Shelf: Points
Write "version": 2 beside its "type"

Draws points as lines that run through them, from each point to the next. The points of a Route become a line per route, those of a Curves to Points a line per path; other points are one line in the order of their rows. A line is as wide as its points are large and takes their colour, so a Point Style in front of it makes it wider or changes its colour on the way. A point of size 0 breaks the line. "pattern" cuts the line into dashes or lets pulses of light run along it.

## In
- points (points): the points the lines run through: a Route, a Curves to Points, a Point Pattern
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- every slider with a number, as "p:<name>", but speed

## Out
- out (color)
- surface (surface)

## Sliders (name = start value, range)
- width = 1 (0 to 50): how wide the lines are: 1 is as wide as the points themselves
- start = 1 (0 to 10): how wide a line is at its start, as a part of "width": 0 is a point
- end = 1 (0 to 10): how wide a line is at its end, as a part of "width": 0 is a point
- ends = "open" (one of open | closed): "closed" also draws from the last point of a line back to its first, for a circle or the outline of a shape
- pattern = "solid" (one of solid | dash | pulse): "dash" cuts the lines into dashes, "pulse" lets soft bright spots run along them. Both are measured along the line, in pixels
- dash = 24 (0 to 2000) [only when pattern is dash or pulse]: how long a dash or a pulse is; 0 with round caps makes dots
- gap = 24 (0 to 2000) [only when pattern is dash or pulse]: how much room there is between two of them
- caps = "round" (one of round | flat) [only when pattern is dash]: the ends of a dash; a round end comes on top of its length
- rest = 0.15 (0 to 1) [only when pattern is pulse]: how bright the line is between the pulses
- speed = 80 (-2000 to 2000) [takes no wire] [only when pattern is dash or pulse]: how fast they run towards the end of the line, in pixels per second; below 0 they run back. To speed up on the way, set this to 0 and give "offset" keys
- offset = 0 (-10000 to 10000) [only when pattern is dash or pulse]: moves them along the line, in pixels
- vary = 0 (0 to 1) [only when pattern is dash or pulse]: lets every line begin at another place, so they do not all run in step
- soft = 0 (0 to 1): how soft the two sides are: 0 is a sharp line, 1 fades from the middle
- gain = 1 (0 to 10): brightness
- blend = "over" (one of over | add | depth): "over" lays lines on top of each other in the order of their rows, "add" sums their light where they cross, "depth" lets the nearest one cover what is behind it: for lines in space with a Camera
- grid = "picture" (one of picture | fine | full | half): how fine the picture of the lines is; "picture" goes with the pixels you see, two cells along each side of one, so a thin line is as sharp as the screen; "fine" is twice as fine as the grid of the canvas, cheaper on a phone
- strands = "1" (one of 1 | 2 | 4 | 8 | 16 | 32): draws every line this many times, beside each other, for a lot of hair out of few points. The points are worked out once, so this is much cheaper than more points
- spread = 12 (0 to 1000) [only when strands is 2 or 4 or 8 or 16 or 32]: for "strands": how far they lie apart, in pixels
- clump = 0.6 (-1 to 1) [only when strands is 2 or 4 or 8 or 16 or 32]: for "strands": 1 brings them together at the end of the line, as a lock of wet hair; 0 keeps them apart all the way; below 0 they fan out
- shadowAt = "every line" (one of every line | every strand) [only when strands is 2 or 4 or 8 or 16 or 32]: for "strands", in the light of a Shade with a "world": the shadow of the shapes of that world on the lines, worked out at every line, or once for the point of the strand they are drawn round (far cheaper, as many times as there are strands; the shadow of a shape is about as wide as a strand, so it hardly shows)
- layer = "picture" (one of picture | page): "page" draws the lines on the page itself, over the picture and under real letters and cards, at every pixel of the screen: as sharp as text, also where the picture is worked out coarser (on a phone, or when a computer has to slow down). It draws them flat, without a camera, with "width", "pattern", "gain" and "blend" (over or add) as they are set, and for at most 8192 points. Wires, routes and diagrams beside cards

## Used in (12, the recipes and the smallest first)
- recipe "A skeleton of light"
- recipe "Lines that flow"
- recipe "Differential growth"
- recipe "Trails of light"
- example "Face Tracker: lines of light on your face, brighter when you open your mouth"
- example "Threads that flow through a noise"
- example "Points that draw the way they have come, in ink"
- example "Hand Tracker: a light that you hold between your fingers"
- example "The music as a landscape of lines"
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it"
- example "Routes: the shortest ways over the hills"
