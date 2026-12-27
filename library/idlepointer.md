# idlepointer: Idle Pointer
Shelf: Input

The mouse or a finger, and while nobody touches the canvas a hand of its own: after "after" seconds without a touch it wanders slowly over the canvas and presses in strokes, until somebody moves, presses or lets go. "pos", "x", "y" and "down" are as those of a Pointer; "points" is one point there, in "colour" and as large as "size" while it presses and 0 (a lifted brush) when not: wire it into a Brush or a Living Paint. "idle" runs from 0 (somebody is there) to 1 (it plays by itself): wire it into the opacity of a hint, or into what changes while nobody is there. "velocity" is how fast "pos" moves, in parts of the canvas per second. With "drives: every node" the pointer of the whole graph plays by itself, so also the nodes that read the mouse themselves (Ink Comb, Elastic, Drag); with "its outputs" only what is wired from it.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- pos (vector)
- x (value)
- y (value)
- down (value)
- idle (value)
- velocity (vector)
- points (points)

## Sliders (name = start value, range)
- drives = "its outputs" (one of its outputs | every node): "its outputs": only what is wired from it plays by itself. "every node": the pointer of the whole graph does, so also the nodes that read the mouse themselves (Ink Comb, Elastic, Drag, a Pointer, a Button) play along. Then its sliders count as they stand: a wire into one is not followed. One Idle Pointer in a graph can do this
- after = 6 (0 to 600): seconds without a touch before it plays by itself
- fade = 1 (0 to 10): seconds it takes to take over. Giving back is at once: the first touch is the real pointer
- start = "by itself" (one of by itself | waits): "by itself": it plays from the first moment, so the piece shows what it does before anybody comes; "waits": the first "after" seconds it stands still too
- speed = 1 (0 to 5): how fast it wanders
- reach = 70 (0 to 100): how much of the canvas it goes over, in %
- strokes = 0.6 (0 to 1): how much of the time it presses: 0 only moves over the canvas, 1 holds down all the time
- seed = 1 (0 to 100): another path
- size = 16 (0 to 200): radius of its point while it presses, in pixels
- colour = [0.1,0.12,0.2] (a list of 3): the colour of its point: the paint, in a Brush

## Used in
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "Hand Tracker: paint over yourself with your fingers"
- example "Hand Tracker: paint yourself onto the paper"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
