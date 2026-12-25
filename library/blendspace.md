# blendspace: Blend Space
Shelf: Utility

States as points on a plane, and where "pos" is, a weight for each: together always 1. The plane is cut into triangles between the points, so at most three have a weight at once and a point far away does not count. Wire its "state" into the "state" of a node with states, and that node mixes its states with these weights: the state with the name of a point takes its weight (or, when no name is the same, the state with its number). "w0" to "w7" are the weights themselves, for any slider. A point in the middle of four (the neutral centre) has the weight alone there, and hands over to the two of a side on the way out. In the studio the plane on top of the panel is where you work: drag the points, keep a look on one, and drag the stick to mix. With "method" on reach every point has a circle of its own, with nearest the closest one wins, and a Scenes then goes to it with its own transition. "numbers" gives the points values of your own, which come out mixed as "n0" to "n3".

## In
- pos (vector): where on the plane, 0 to 1 (y downwards: the "pos" of a Pointer). It replaces x and y
- every slider with a number, as "p:<name>", but soft

## Out
- state (value)
- w0 (value)
- w1 (value)
- w2 (value)
- w3 (value)
- w4 (value)
- w5 (value)
- w6 (value)
- w7 (value)
- n0 (value)
- n1 (value)
- n2 (value)
- n3 (value)

## Sliders (name = start value, range)
- points = "bb 0.5 0.5\none 0.5 0\ntwo 1 0.5\nthree 0.5 1\nfour 0 0.5" (text): one point a line: its name and its place on the plane, x and y from 0 to 1 (y downwards). At most 8. For "method: reach" a line may go on with "reach 0.3" (how far it counts) and with "rest" (the point that has the weight where no other has). # starts a note
- x = 0.5 (0 to 1): where on the plane, from left to right
- y = 0.5 (0 to 1): where on the plane, from top to bottom
- method = "triangles" (one of triangles | reach | nearest): who has a weight: "triangles" the three points around the place, "reach" every point as far as its circle goes, "nearest" the closest point
- soft = 1 (0 to 1) [takes no wire] [only when places is live]: how gradually one point goes over into the next: 1 all the way, 0 at once
- wander = 0 (0 to 1) [only when places is live]: how far the points drift around their places by themselves. They never touch, however high it is. 0 is still and costs nothing
- speed = 0.35 (0 to 4) [only when places is live]: how fast they drift
- push = 0 (0 to 4) [only when places is live]: how much faster they go while "pos" moves: with a Pointer, while the mouse does
- numbers = "" (text): numbers of your own on the points: a name and a value for each point a line, such as "glow 0 0.2 1 0 0.5". Mixed with the weights they come out as "n0" to "n3"

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"places":"live"}

## Used in
- example "Blend Space: one word between five styles, with a block that is a joystick"
- example "Blend Space: one ring between five materials"
- example "Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile"
