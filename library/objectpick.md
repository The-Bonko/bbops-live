# objectpick: Object Pick
Shelf: Input

An object of a model that feels the pointer. Wire the "id" of a Render Mesh into "id" and type the name of the object as it is in the file into "object" (a group of the file stands for all it holds; empty is any object). "over" is 1 while the pointer is over it, "down" while it is pressed on it, "click" is the seconds since a click on it and "enter" the seconds since the pointer came onto it: wire those into an Event, a Director or a Toggle. "hit" is the number of the object under the pointer (1 for the first object of the file, 0 for none), "copy" that of the copy of a Copy to Points (from 1). A click is a press that is let go without moving: a drag that turns the camera does not count. With "copies" "each" every copy of a Copy to Points is one by itself: a click on one tree of a forest. "place" is a point where the object stands: wire the mesh that the Render Mesh draws into "mesh", and "place" into the "points" of a Light or of a label; "x", "y" and "z" say the same in numbers, for the x, y and height of a Light (cheaper in a Shade). "on" is 1 after a click and 0 after the next, in "fade" seconds: a lamp that a click turns on, without a Toggle.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- id (mono): the "id" of a Render Mesh: the number of the object in every pixel
- mesh (mesh): for "place": the mesh that the Render Mesh draws (the "mesh" of a Mesh In or of a Copy to Points)
- every slider with a number, as "p:<name>"

## Out
- over (value)
- down (value)
- click (value) "event"
- enter (value) "event"
- hit (value)
- copy (value)
- on (value)
- place (points)
- x (value)
- y (value)
- z (value)

## Sliders (name = start value, range)
- object = "" (text): the name of the object (or of a group of the file) as it is in the model; empty is any object. Not upper or lower case
- copies = "as one" (one of as one | each): the copies of a Copy to Points: "as one" all of them are the object, "each" every copy is one by itself (a click on one tree of a forest)
- ahead = 0 (-100 to 100): for "place": how far the point lies in front of the middle of the object (towards you), in % of the canvas height
- above = 0 (-100 to 100): for "place": how far the point lies above the middle of the object, in % of the canvas height
- fade = 0.4 (0 to 10): for "on": in how many seconds it goes from off to on and back
- still = 2 (0 to 50): how far the pointer may move between press and release for a click, in % of the canvas height

## Used in
- example "A low-poly island: turn it with the mouse, the lighthouse answers the pointer"
- example "Walk on the island: click the lighthouse, the houses and the boat"
- example "Dusk on the island: the lighthouse lights the trees, and every lamp throws sharp shadows"
