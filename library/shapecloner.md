# shapecloner: Shape Cloner
Shelf: Recipes

Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time. Wire a Falloff into "falloff" and the copies near it do the same, wherever you drag it or the mouse takes it; "wave: off" leaves only that. Wire a picture into "shape" for a shape of your own, with a Point Value inside it for what changes. A "click" or an Onset in "time" plays the wave from there. Inside are a Point Pattern, a Stagger, a Point Style, a Shape with a Point Value and a Render Points: press I to see them, and "Make editable" to change more.

## In
- falloff (mono) "mask": where the copies change whatever the wave does: a Falloff, a Noise, the "motion" of a camera. Read at the fixed place of each copy
- shape (color): a shape of your own in the place of the one below: the square in the middle of this picture lies on every point. Put a Point Value in it and it differs per copy
- time (value): the seconds the wave counts on: the clock when nothing is wired in, or the seconds since a click or a kick
- camera (camera): a Camera to look through; without one you look straight from the front
- every slider with a number, as "p:<name>", but count, width, height

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- form = "star" (one of star | circle | lamp | ring | box | polygon | cross): what stands on every point, and how it changes: a star opens, a box gets round, a ring thin, a lamp stays as it is; with something in "shape" that is it
- pattern = "hex" (one of grid | hex | rings | disc | line | random): how the copies lie
- count = 150 (1 to 20000) [takes no wire]: about how many copies there are: a grid and rings are filled up to a whole number
- size = 1 (0 to 10): how large they are: at 1 they just touch
- tempo = 2 (0.05 to 600): how many seconds the wave takes to go through all of them
- overlap = 0.35 (0 to 1): how many move at the same time: 0 is one after another, 1 all at once
- grow = 0.6 (0 to 6): how large a copy becomes when it changes: 1 stays the same, 0 is gone
- turn = 90 (-720 to 720): how many degrees it turns meanwhile
- colour = [0.93,0.94,0.96] (a list of 3): the colour at rest
- accent = [0.867,1,0.459] (a list of 3): the colour it changes to
- wave = "back and again" (one of back and again | again | back | stay | off): what the wave does at its end: go back and start again, start again, go back once, or stay. "off": there is no wave, only what comes in at "falloff"
- order = "from the middle" (one of from the middle | from a place | in a direction | one by one | random): who goes first
- direction = 0 (-180 to 180): for "in a direction": which way it runs, in degrees: 0 from left to right, 90 from top to bottom
- ease = "smooth" (one of linear | smooth | ease out | overshoot | bounce): how a copy changes: at one speed, softly, fast at first, past the end and back, or with a few bounces
- width = 150 (1 to 400) [takes no wire]: how wide the pattern is, in % of the canvas height
- height = 84 (1 to 400) [takes no wire]: how high the pattern is, in % of the canvas height

## Presets
- Bloom: {"form":"star","pattern":"rings","count":127,"width":90,"height":90,"tempo":2.2,"overlap":0.4,"order":"from the middle","turn":90,"grow":1.15,"ease":"overshoot"}
- Wave: {"form":"box","pattern":"grid","count":180,"size":0.95,"tempo":2.5,"overlap":0.3,"order":"in a direction","direction":25,"turn":90,"grow":0.45}
- Scatter: {"form":"cross","pattern":"random","count":110,"size":0.7,"tempo":3,"overlap":0.25,"order":"random","turn":180,"grow":1.6,"ease":"overshoot"}
- Marquee: {"form":"lamp","pattern":"line","count":21,"size":0.6,"tempo":1.6,"overlap":0.15,"order":"one by one","wave":"back and again","turn":0,"grow":1.8}
- Only the falloff: {"form":"star","pattern":"hex","count":150,"wave":"off","turn":180,"grow":0.3}
