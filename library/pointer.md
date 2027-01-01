# pointer: Pointer
Shelf: Input

The mouse or a finger as numbers. "x" and "y" run from 0 to 1 over the canvas (y downwards); "pos" is both as one vector (wire it into the "pos" of a Shape). "down" is 1 while it is pressed, "speed" is canvas heights per second, "inside" is 1 while it is over the canvas, "pressed at" is the place where it went down last, which stays there while the pointer moves on (the middle until the first press). "pressure" is how hard a pen or a finger presses, 0 to 1 (0.5 for a mouse), and "tilt" is how far a pen leans, from -1 to 1 as (x, y). "click" and "release" are the seconds since the last press and release: wire them into a Toggle or a Counter. "glow" is a soft dot under it, as a mask, and "motion" is that dot times its speed, as a direction (pixels per second). With "area" it feels only a frame you drag on the canvas, or a mask of a Layout, and runs from 0 to 1 in there: a joystick, and with two Pointers two of them. In the studio, switch on Play (M) so that the canvas gets the mouse.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- pos (vector)
- x (value)
- y (value)
- down (value)
- click (value) "event"
- release (value) "event"
- speed (value)
- inside (value)
- pressure (value)
- tilt (vector)
- pressed (vector) "pressed at"
- glow (mono) "mask"
- motion (vector) "flow"

## Sliders (name = start value, range)
- radius = 90 (5 to 400): for "glow" and "motion": the size of the dot
- area = "whole canvas" (one of whole canvas | frame | block): where it feels the pointer. "frame" is a rectangle you drag on the canvas, "block" a mask of a Layout. Inside it "pos", "x" and "y" run from 0 to 1
- in = "" (text): the mask of a Layout node that feels the pointer
- x = 50 (0 to 100) [only when area is frame]: the middle of the frame, in % of the canvas width
- y = 50 (0 to 100) [only when area is frame]: the middle of the frame, in % of the canvas height
- width = 40 (1 to 100) [only when area is frame]: in % of the canvas width
- height = 60 (1 to 100) [only when area is frame]: in % of the canvas height
- outside = "stays" (one of stays | to rest): what "pos" does when the pointer is outside: stay where it was, or go back to the middle (a Follow behind it makes that a glide)
- zoom = 1 (0.01 to 20): the scale of a Transform the points are seen through behind their block: wire the same number in, so it pushes and grabs them where they are drawn, and "pos", "x" and "y" are in their world
- stretch = 1 (0.05 to 5): the "stretch" of that Transform, for a view that is taller than wide
- viewx = 0 (-1000 to 1000): the "x" of that Transform, in % of the canvas width: wire the "x" of a View in, for a view that is moved
- viewy = 0 (-1000 to 1000): the "y" of that Transform, in % of the canvas height

## Used in (60, the recipes and the smallest first)
- recipe "Something that follows the mouse"
- recipe "A trail behind the mouse"
- recipe "Sand on a plate"
- recipe "Letters on cords"
- recipe "Smoke from the mouse"
- recipe "Letters pushed by the mouse"
- recipe "A grid that makes way for the mouse"
- recipe "The next text at every click"
- recipe "A click that changes it"
- recipe "A sound on a click"
- recipe "Delay per letter on the mouse"
- recipe "Ripple from the click"
- and 48 more
