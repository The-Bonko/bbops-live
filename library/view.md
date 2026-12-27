# view: View
Shelf: Input

The view of a flat world that is larger than the canvas: a swarm of cards, a map, a wall. The wheel and two fingers zoom in at the place of the pointer, a drag on the ground moves the view. Wire "scale", "x" and "y" into a Transform behind the Points End, and the same three into the "zoom", "view x" and "view y" of a Pointer and a Point Grab, so they push and grab the points where they are drawn. Wire the points of the world (out of the Points End, in front of that Transform) into "points": when "go" fires the view glides until they fill the canvas (it starts there), and a press on one of them does not move the view. Once the hand moves the view it stays where the hand left it, until "go" fires again.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points of the world, as they are in front of the Transform: what "go" brings into view, and what a press does not move the view on
- go (value): an age that falls back to 0 (the "click" of a Menu or a Pointer): for "follow" seconds after it, and after the start, the view glides to where all points fill the canvas
- every slider with a number, as "p:<name>"

## Out
- scale (value)
- x (value)
- y (value)

## Sliders (name = start value, range)
- start = 1 (0.01 to 20): how far it is zoomed in at the start: 1 shows the world as it is, 0.5 twice as much of it
- least = 0.05 (0.001 to 20): how far out it goes at most
- most = 4 (0.01 to 100): how far in it goes at most
- wheel = 1.3 (0 to 10): how fast the wheel zooms: 0 leaves the wheel alone. Two fingers always follow the fingers
- drag = "ground" (one of ground | always | off): what a drag moves: "ground" moves the view when the press began where no point of "points" is, "always" also on a point, "off" never
- follow = 4 (0 to 60): the seconds after "go" in which the view keeps gliding to where the points fill the canvas, while they still find their places. 0 never fits
- ease = 0.25 (0.01 to 5): about how many seconds the glide takes
- margin = 8 (0 to 45): the room left around the points when they fill the canvas, in % of the canvas on each side
- above = 0 (0 to 45): more room left free at the top when the points fill the canvas, in % of the canvas height: for a title that lies over them
- below = 0 (0 to 45): more room left free at the bottom, in % of the canvas height: for a bar of buttons
- stretch = 1 (0.05 to 5): the "stretch" of the Transform, for a view that is taller than wide: wire the same number in

## Used in
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to"
