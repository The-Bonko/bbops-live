# band: Band
Shelf: Input

How loud the sound is between two frequencies, from 0 to 1: a kick or a bass between 40 and 150 Hz, a voice between 300 and 3000, hi-hats above 6000. 1 is the loudest this band gets in the whole file. "attack" and "release" smooth it: the seconds it takes to rise and to fall. Wire "audio" of an Audio In into it and its output onto any slider. In the Audio view of the Context Panel you see the bands as boxes over the spectrum: drag a new box to make one, or drag a box to move its range. The preset "Level" listens to everything.

## In
- audio (audio): the sound: the "audio" of an Audio In
- the sliders gain, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- low = 60 (20 to 20000) [takes no wire]: the lowest frequency it listens to, in Hz
- high = 250 (20 to 20000) [takes no wire]: the highest frequency it listens to, in Hz
- attack = 0.01 (0 to 2) [takes no wire]: seconds it takes to rise: 0 follows every hit at once
- release = 0.15 (0 to 4) [takes no wire]: seconds it takes to fall again: longer is calmer
- gain = 1 (0 to 4): times this: 1 gives 0 to 1
