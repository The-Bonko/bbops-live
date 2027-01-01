# controls: Controls
Shelf: Input

Steers one thing with the keys (the arrows, W A S D) and a touch stick, as in a game: it speeds up, slides to a stop and, from the side, jumps. "x" and "y" are where it is, in % of the canvas, as the x and y of a Shape: wire them there, into a Camera, a Transform or the "place" of a Button (a trigger area). "pos" is the same from 0 to 1, as the "pos" of a Pointer. "as: side" is a platform game: left and right steer, gravity pulls it down to "floor", and up, W, space, a drag up or an event into "jump" makes it jump, only from the floor. "as: top" is seen from above: four ways, no gravity. A game pad steers as the keys do (its stick or cross, the A button jumps), and two Controls with "player 1" and "player 2" are two players on one keyboard or two pads. A Tilt in "steer" rolls it by tilting a phone. It remembers where it is, so it plays from the start. The canvas must have the focus for keys: in the studio switch on Play (M) and click the canvas.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- steer (vector): more steering from outside, -1 to 1 each way (y downwards), added to the keys: a Blend Space, a Drag, a tracked hand
- jump (value) "event": an event that jumps: the "click" of a Button, the age of a Key
- every slider with a number, as "p:<name>"

## Out
- x (value)
- y (value)
- pos (vector)
- speed (value)
- ground (value)
- jumped (value) "event"

## Sliders (name = start value, range)
- as = "side" (one of side | top): "side": a platform game, with gravity and a jump. "top": seen from above, four ways and no gravity
- keys = "arrows and wasd" (one of arrows and wasd | arrows | wasd | player 1 (wasd) | player 2 (arrows)): which keys steer. The jump is up, W or space. "player 1 (wasd)" and "player 2 (arrows)" are two players on one keyboard, each jumping with its own up key. A game pad steers too: the first as W A S D (its A button is space), the second as the arrows
- touch = "stick" (one of stick | off): "stick": a press anywhere and a drag from there steers, as a stick on a game pad; a drag up jumps. Also with the mouse
- speed = 40 (0 to 400): the top speed, in % of the canvas a second
- grip = 0.15 (0.01 to 3): about how many seconds it takes to get to the top speed
- friction = 0.25 (0.01 to 5): about how many seconds it slides on once you let go
- gravity = 300 (0 to 3000): for "side": how hard it falls, in % of the canvas a second, each second
- jump = 110 (0 to 600): for "side": how fast it leaves the floor, in % a second. Higher jumps higher
- bounce = 0 (0 to 1): how much it bounces back from the edges: 0 stops there
- startx = 50 (0 to 100): where it starts, in % of the canvas width
- starty = 80 (0 to 100): where it starts, in % of the canvas height
- left = 5 (-100 to 200): the left edge it stops at, in % of the canvas width
- right = 95 (-100 to 200): the right edge it stops at
- top = 5 (-100 to 200): the top edge it stops at, in % of the canvas height
- floor = 80 (-100 to 200): the floor: where it stands from the side, the lower edge from above
- reach = 0.12 (0.02 to 1): for the touch stick: how far a drag goes for full speed, in canvas heights

## Used in (8, the recipes and the smallest first)
- recipe "Steer with the keys"
- recipe "Roll it by tilting"
- recipe "Two players on one keyboard"
- recipe "A trigger area"
- recipe "Collect with a hit"
- recipe "The camera follows and shakes"
- example "A mini game, all of the Spline round: run with the arrows or W A S D, jump with space, catch the lime ring, and Reset the score"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
