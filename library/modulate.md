# modulate: Modulate
Shelf: Generate

A number that moves by a rule, between "from" and "to": choose what it listens to (the clock, a click, the pointer, the sound, the wheel, any number) and what it makes of that, or write it as an expression. Wire it into a slider. The ~ beside a slider makes the same thing without a node. Dive in to see the small nodes it is made of.

## In
- value (any): for the source "value": the number it listens to
- every slider with a number, as "p:<name>", but beats

## Out
- out (value)

## Sliders (name = start value, range)
- source = "time" (one of time | click | hover | sound | scroll | value): what it listens to: the clock, a click or the pointer on the canvas, the sound, the scroll wheel, or the number wired into "value"
- band = "level" (one of level | bass | mid | high | block): which part of the sound: block is an output of a block of sound on this level (an Audio In, a Band, an Onset, a Beat); level, bass, mid and high are the old sound of the page
- shape = "pingpong" (one of pingpong | loop | wander | random | steps | push | repeat | gate | toggle | count | spin | follow | expression): what it makes of that. pingpong: there and back. loop: there, and again from the start. wander: noise. random: from one random number to the next. steps: in jumps. push: up and softly down again. repeat: such a push every so many seconds, for as long as it lasts. gate: there as long as it lasts. toggle: there, and back the next time. count: one step further every time. spin: on and on. follow: along with the number itself. expression: what you write
- expr = "sin(t * 2) * 0.5" (text): the number itself, written out: t (seconds), aspect (the width of the canvas over its height), pi, tau, numbers, + - * / %, brackets, and min, max, abs, sin, cos, floor, ceil, round, fract, sign, sqrt, exp, log, tan, atan, pow, step, clamp, mix, mod, smoothstep, random, noise
- from = 0 (-1000 to 1000): the number at rest
- to = 1 (-1000 to 1000): the number at its furthest. For "spin": from "from" to "to" is what it goes on by in one round
- tempo = "every" (one of every | beats | fit): every: one round in so many seconds. beats: one round in so many beats, of the tempo of the Conductor (120 a minute without one). fit: so many rounds in the length of the timeline, so a loop closes without a seam
- every = 2 (0.05 to 600): seconds for one round; for "random" the seconds from one number to the next, for "repeat" from one push to the next
- beats = 4 (0.0625 to 256) [takes no wire]: beats for one round; for "random" the beats from one number to the next
- times = 2 (1 to 600): rounds in the length of the timeline; for "random" how many numbers
- phase = 0 (0 to 1): where in its round it starts
- width = 0.5 (0 to 1): the part of a round that it is there
- detail = 0.3 (0 to 1): how much small, faster movement lies on top
- hold = 0.5 (0 to 1): the part of the time that it stands still: 0 glides on and on, 1 jumps from number to number
- seed = 1 (0 to 99): another seed, another way
- steps = 4 (2 to 64): how many places it stops at, the first and the last too
- threshold = 0.5 (0 to 1): above this it counts as on
- attack = 0.1 (0 to 5): seconds to get there
- release = 0.8 (0 to 10): seconds to come back
- smooth = 0.3 (0.05 to 5): about how many seconds it takes to get there
- bounce = 0 (0 to 1): 0 arrives without swinging, 1 swings for a long time
- cumulative = "off" (one of off | on): on: each round starts where the last one ended, so it goes on: from "from" to "to", then on by as much again, and again. Ping-pong goes on forward instead of back, eased in every round. Loop goes straight on. Steps: the last place of a round is the first of the next. Wander and Random drift forward, on average by "to" minus "from" in a round. Count hits goes on counting instead of starting again
- ends = "never" (one of never | stop | wrap): for "cumulative": never: on and on. stop: it stays at "at". wrap: after "at" it goes back by that much, so an angle stays within one turn
- at = 360 (-100000 to 100000): stop: the number where it stops. wrap: how far it goes from "from" before it begins again at "from" (360 for a whole turn)
- window = "off" (one of off | on): on: it only listens between "opens" and "closes", in seconds on the clock. What began in there finishes
- opens = 0 (0 to 3600): the second from which it listens
- closes = 4 (0 to 3600): the second at which it stops listening

## Used in (1, the recipes and the smallest first)
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
