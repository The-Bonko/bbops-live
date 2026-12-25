# pointgrab: Point Grab
Shelf: Points

Takes hold of the points under the pointer when it goes down, between Points Begin and Points End. They go where the pointer goes until it comes up, and keep the speed they had: so you can throw them. Put it behind the Point Forces, and for cloth in front of the Hold Together, which then hangs from your hand. For a hand in front of a camera, wire the place of a finger into "pos" and the pinch of a Hand Tracker into "press". With a Camera, wire the same one in here. Points carry "held" for a node behind it: 1 while they are held.

## In
- points (points): the points to take hold of
- pos (vector): where the hand is, from 0 to 1 over the canvas: the "pos" of a Pointer, a finger of a Hand Tracker. Without it that is the mouse or a finger on the screen
- press (mono): above 0.5 it holds on, below it lets go. Without it that is the button of the mouse or a finger on the screen
- camera (camera): the Camera the points are seen through; without one you look straight from the front
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- radius = 40 (1 to 1000): how far around the pointer it takes hold, in pixels
- lag = 0.04 (0 to 2): about how many seconds they are behind the pointer: 0 is at once, more feels heavy
- edge = 0 (0 to 1): how soft the edge of the hand is: 0 holds all it took as one stiff plate, 1 holds only the middle firmly and the rest ever more loosely, so cloth folds round the hand without a ring of small folds. Until this is set or wired it holds as one plate
- lift = 0 (-200 to 200): how far towards you what you hold comes, in % of the canvas height. Until this is set or wired it keeps its depth

## Used in
- example "A word that falls apart into letters"
- example "Type fall: words that drop to the floor and can be thrown"
