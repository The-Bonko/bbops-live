# follow: Follow
Shelf: Simulate
Write "version": 2 beside its "type"

A number that follows the number coming in, with a delay. A Vector works too: x and y each follow. "smooth" glides towards it, "spring" shoots past and swings back. Behind a square Oscillator a jump becomes a movement.

## In
- source (any): the number to follow, or a Vector such as the "pos" of a Pointer (of a field: the number at the middle of the canvas)
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "smooth" (one of smooth | spring): glide towards it, or shoot past and swing back
- time = 0.5 (0.05 to 5): about how many seconds it takes to get there
- bounce = 0.5 (0 to 1): for "spring": 0 arrives without swinging, 1 swings for a long time

## Used in
- recipe "A button that reacts"
- recipe "A click that changes it"
- recipe "Scroll turns it"
- recipe "A key that lights it up"
- example "Routes: the shortest ways over the hills"
- example "Rays: a gold ring in a photo studio"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Hand Tracker: a light that you hold between your fingers"
- example "Blend Space: one word between five styles, with a block that is a joystick"
- example "Curve Hit: a bell on a sign that feels the pointer, and rings"
- example "Dispersion: a gem that splits light into a rainbow"
- example "Goop: balls that melt into each other"
