# falloff: Falloff
Shelf: Adjust

Says where something counts: 1 inside a shape, fading to 0 over "reach". Drag the shape on the canvas, or wire the "pos" of a Pointer into it. Wire it into the "drive" of a Point Style and only the copies near it change, or into the "mask" of any node. With a "distance" wired in (of a Shape, or of the Distance node) that is the shape: 1 where it is 0 and inside. Under Edge the rim gets ragged with noise, under Rings it becomes ripples, under Grow it spreads out from a moment on. Wire another Falloff into "with" to put two together.

## In
- distance (mono): in pixels: a shape of your own in the place of the one below
- pos (vector): where the middle is, as a part of the canvas (0 to 1, y downwards: the "pos" of a Pointer). It replaces x and y
- with (mono) "mask": another Falloff (or any mask) to put together with this one, as "combine" says
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>", but amount, size, evolve, wavelength, speed

## Out
- out (mono) "mask"
- distance (mono) "distance"
- direction (vector) "direction"

## Sliders (name = start value, range)
- shape = "circle" (one of circle | box | linear): "circle" and "box" are 1 inside and fade all around. "linear" is 1 on one side of a line and fades on the other
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 20 (0 to 300): the part where it counts fully, in % of the canvas height
- height = 20 (0 to 300): the part where it counts fully, in % of the canvas height
- round = 0 (0 to 1): rounds the corners of the box: 1 is as round as it can be
- turn = 0 (-180 to 180): degrees; for "linear" the way it fades: 0 is to the right, 90 is down
- reach = 120 (1 to 2000): pixels over which it fades
- ease = "linear" (one of linear | smooth | smoother | ease in | ease out): how it fades from 1 to 0: "smooth" eases in and out, so there is no kink where the fade starts and ends (which shows when it moves); "linear" has one at both ends
- curve = 1 (0.1 to 6): above 1 it stays close to the edge, below 1 it reaches further
- offset = 0 (-1000 to 1000): pixels: above 0 the shape grows, below 0 it shrinks
- strength = 1 (0 to 1): the most it gives: 0.5 is half everywhere
- invert = "off" (one of off | on): "on": 0 inside and 1 far away
- combine = "multiply" (one of multiply | max | add | subtract | min): with a mask in "with": "multiply" keeps where both count, "max" where either does (two spots), "add" adds them up, "subtract" cuts this one out of the other, "min" keeps the weaker
- edge = "off" (one of off | ragged | multiply | add): noise on the falloff: "ragged" moves the edge in and out, "multiply" makes holes in it, "add" lays noise on top
- amount = 0.5 (0 to 1) [takes no wire] [only when edge is ragged or multiply or add]: how strong the noise is; for "ragged" how far the edge moves, as a part of "size"
- size = 80 (2 to 1000) [takes no wire] [only when edge is ragged or multiply or add]: size of the noise, in pixels
- evolve = 0 (0 to 4) [takes no wire] [only when edge is ragged or multiply or add]: how fast the noise changes; 0 holds it still
- rings = "off" (one of off | sine | triangle | saw | pulse): turns the falloff into ripples: rings around a circle, bands along a line, contours around a box or a shape of your own
- wavelength = 60 (2 to 1000) [takes no wire] [only when rings is sine or triangle or saw or pulse]: from one ring to the next, in pixels
- speed = 0 (-4 to 4) [takes no wire] [only when rings is sine or triangle or saw or pulse]: rings per second; above 0 they run outwards
- area = "within" (one of within | everywhere): "within": the rings fade out with the falloff; "everywhere": they go on as far as the canvas
- grow = 0 (-2000 to 2000): pixels per second that the shape grows, from "start" on; below 0 it shrinks
- start = 0 (0 to 600): the second it starts to grow

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"ease":"smooth"}

## Used in
- recipe "Burst from the click"
- recipe "Shapes that answer the mouse"
