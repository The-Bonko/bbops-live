# conductor: Conductor
Shelf: Generate

One place for the movement and the main sliders of a piece. Every channel is a slider here and an output: give it keys, a Drive (~) or just a number, and wire it into as many sliders as you like. Each wire has its own range and its own delay, so one movement goes through them like a wave. The tempo is for everything that counts in beats.

## In
- time (any): what the keys of the channels count on, in seconds: wire the "click" of a Pointer in and a click plays them. The clock when nothing is wired in
- every slider with a number, as "p:<name>", but bar

## Out
- out (value)

## Sliders (name = start value, range)
- tempo = 120 (20 to 400): beats in a minute, for every Drive and Modulate that counts in beats. Wire the "tempo" of a Beat into it and they follow the music
- bar = 4 (1 to 32) [takes no wire]: beats in a bar: the stronger lines of the Motion view
