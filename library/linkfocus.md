# linkfocus: Link Focus
Shelf: Points

Says for every point how near it is, along the links, to the point that is pointed at, as a number under the name "focus": 1 for that point itself, "falloff" times less for every link further, and down to -1 for the points outside it while something is pointed at; 0 for all when nothing is. Wire the points (out of the Points End), the Links that join them, and into "at" the "pos" of a Pointer. A Point Style on "focus" from 0 to 1 makes what belongs together larger, a second one from 0 to -1 makes the rest pale; a Link Lines behind it takes the colours along, so the wires fade with their points. It spreads one link every "delay" seconds, so the neighbours come up one after another. With a number in "pick" (a row, counted from 1; 0 is none) that row is the picked one instead: a search, a step of a story.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points, as they are onto: out of the Points End
- links (points): the pairs that belong together: a Links
- at (vector): the place that points, 0 to 1 over the canvas, in the world of the points: the "pos" of a Pointer (with the view wired into it). The point whose size it is in is picked. Without it that is the pointer on the canvas
- pick (value): a row, counted from 1, that is picked instead of what is pointed at; 0 is none
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- name = "focus" (text): the name of the number it writes; a point carries four, so on points that are full it can take the place of one that is no longer needed
- reach = 1 (0 to 6): how many links far it spreads from the picked point: 0 is only that point, 1 with what it is linked to
- falloff = 0.7 (0 to 1): how much of the focus is left for every link further: 1 gives all of them the same
- delay = 0.08 (0 to 2): the seconds it takes to go one link further, and to let go one link: 0 is at once
- fade = 0.2 (0.001 to 5): about how many seconds a point takes to come up or to step back
- rest = 0.14 (0 to 5): the seconds the pointer has to stay on a point before it is picked, and twice that before it lets go: a sweep over many points picks none

## Used in
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to"
