# distance: Distance
Shelf: Filter
Write "version": 2 beside its "type"

How far every place is from the seed, in pixels, going around what is expensive. It is a map, not a simulation: nothing in it travels, a Wave behind it does that. The method "steady" gets there in many small steps; "fast" has the whole map in every picture, so it follows a seed that moves. "direction" points the way back to the seed. "cost" is how hard a place is to cross: 1 is normal, 6 is slow ground.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- seed (mono) "mask": where the distance is 0: every place above 0.5
- cost (mono): how hard each place is to cross

## Out
- distance (mono) "distance"
- direction (vector) "direction"

## Sliders (name = start value, range)
- method = "steady" (one of steady | fast): how the distances are worked out. Neither is a simulation: both give how far each place is, and it is Wave that moves. "fast" works out the whole canvas afresh in every picture, so it follows a seed that moves at once, with straight ways at any angle. "steady" does one step of the grid at a time and keeps what it had: light, but after a change it takes many pictures before far places know
- directions = "free" (one of free | 8 | 4): how a way may run: "free" at any angle, "8" straight and diagonal, "4" only across and up and down
- snap = "off" (one of off | on): "direction" points exactly at the next cell of the grid on the way back (one of 8, or of 4 with directions "4"), so what follows it runs in straight pieces with corners. Directions "free" is then solved as "8"
- grid = "full" (one of fine | full | half | quarter | eighth): the resolution it solves at: "fine" is twice as fine as the grid of the canvas (four times the work); coarser is cheaper, and gives a coarser maze with "snap"
- rounds = "3" (one of 1 | 2 | 3 | 4): how often it goes over the whole canvas when a "cost" is wired in: more finds better ways through ground with many corners, fewer is faster

## Used in (3, the recipes and the smallest first)
- example "Water: waves that meet and run through each other"
- example "Points with memory: a crowd that makes room"
- example "Routes: the shortest ways over the hills"
