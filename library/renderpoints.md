# renderpoints: Render Points
Shelf: Points
Write "version": 2 beside its "type"

Draws points as a picture: every point a dot of its own size and colour. "add" sums their light, "over" lays them on top of each other in the order of their numbers, "depth" lets the nearest point cover (for points behind a Camera). "surface" is for a Shade, which lights every round point as a little ball, together with other surfaces. The other outputs say where that surface is, for a Depth Composite or a look of your own: "depth" is how far it is from the camera in pixels, "normal" where it faces, "thickness" how much of all points together lies behind a pixel. "motion" is how fast the point there moves over the screen, in pixels per second, with everything that moves it (the Camera too), and "id" is its number: the row of the point plus 1, and 0 where there is nothing. Read an id straight from here: a node that blends or blurs it makes another number of it. They cost nothing until you use them.

## In
- points (points): the points to draw
- stamp (color): for the shape "stamp": a picture drawn at every point (the square in the middle of it), with the size, turn and colour of the point
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- every slider with a number, as "p:<name>", but shutter

## Out
- out (color)
- surface (surface)
- depth (mono) "depth"
- normal (color) "normal"
- thickness (mono) "thickness"
- motion (vector) "flow"
- id (mono) "id"

## Sliders (name = start value, range)
- shape = "disc" (one of disc | gaussian | glow | square | stamp | splat): "gaussian" is a soft blob that fades from its middle, without an edge; "stamp" draws the picture wired into "stamp" at every point; "splat" draws the splats of a Splat In as they were captured: each a blob stretched and turned in space (a point that is no splat is a round blob). Use it with blend "sorted"
- blend = "add" (one of add | over | depth | sorted | nearest): "add" sums the light of points that overlap, "over" covers in the order of the rows, "depth" lets the nearest point cover, "sorted" covers from back to front: the points are sorted by depth on the video card in every picture, so see-through splats are right from every side (it costs a few passes more). "nearest" is for opaque splats that make a skin (a Volume to Splats): the nearest splat of every pixel wins without sorting, a flat one as a disc in space, and a small plane through the colours and normals of the splats around each pixel smooths the skin and keeps its edges. Use it with the shape "splat"
- scale = 1 (0 to 20): makes every point larger or smaller
- soft = 0.3 (0 to 1): how soft the edge of a dot is
- gain = 1 (0 to 10): brightness
- facing = 0 (0 to 1): for a Shade: what the light sees of a point. 0 is a ball of its own, so sand stays loose grains; 1 is the normal the point carries, so all grains together are lit as the heap they lie in. In between is both. A Point Normal in front of this says how they lie ("height" with a picture of the heap); points on a ball or a helix know it already
- grid = "picture" (one of picture | fine | full | half): how fine the picture of the points is; "picture" goes with the pixels of the picture, two cells along each side of one, so small points are round and, in a Shade with "edges" on smooth, have no steps (it takes the most memory); "fine" is twice as fine as the grid of the canvas
- filter = "16" (one of off | 4 | 16): for the shape "stamp": how many times the stamp is looked at inside one cell of the picture. A thin line of a stamp is less than a cell wide when the point is small; "off" gives a dotted line, "4" and "16" a line (16 costs four times as much)
- streaks = "off" (one of off | on | blur): "on" draws a moving point as a streak along the way it moves (points in a Points block have a speed; a point that stands still stays a dot). It is a way to draw points, live on the canvas too. "blur" is the blur of a camera on every point: it is smeared over the way it went over the screen while the shutter was open, with everything that moves it (the Camera too), and its light is spread over that way, so a fast point is longer and fainter. Live on the canvas, and in a render it goes together with "motion blur" on the Output: fewer pictures in between are needed there
- stretch = 0.05 (0 to 0.5): for streaks: a streak is as long as the way the point travels in this many seconds
- shutter = 1 (0 to 16) [takes no wire] [only when streaks is blur]: for "blur": how long the shutter is open for these points, in times the "shutter" of the Output (the one place where it is set for the whole project). 1 follows it; 2 smears twice as far
- path = "auto" (one of auto | straight | curved): for "blur": "curved" bends the smear along the way the point really went (it remembers two steps), so a point in a whirl leaves an arc; "straight" is a line and costs less. "auto" is curved on Desktop and Render, straight on Web

## Used in (41, the recipes and the smallest first)
- recipe "Text made of dust"
- recipe "A grid that makes way for the mouse"
- recipe "A picture in dots"
- recipe "Shapes that open one after another"
- recipe "Dots that ripple from a click"
- recipe "A splat capture that turns into another"
- recipe "Shapes that answer the mouse"
- recipe "Points that gather round the mouse"
- recipe "A slow ring of glowing points in 3D"
- recipe "Flock"
- recipe "It spreads from point to point"
- recipe "Fireflies"
- and 29 more
