# glow: Glow
Shelf: Light

The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius". It is built from blurs of ever wider reach, so a wide glow costs no more than a small one. "falloff" says whether the light stays close or spreads, the two colours tint the glow near and far.

## In
- source (color): the picture that glows
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- radius = 160 (4 to 1000): how far the glow reaches, in pixels
- exposure = 0.5 (0 to 10): how bright the glow is
- falloff = 1.4 (0.3 to 2.5): below 1 the glow stays close to what shines, above 1 it spreads wide
- threshold = 0.5 (0 to 2): only what is brighter than this glows; 0 lets everything glow
- inner = [1,1,1] (a list of 3): tints the glow close to what shines
- outer = [1,1,1] (a list of 3): tints the glow far away
- blend = "add" (one of add | screen | glow only): add: the glow on top of the source. screen: the same, and it never clips. glow only: without the source
- grid = "half" (one of full | half | quarter): the resolution of the finest glow: "full" keeps a small glow around thin lines sharp (four times the work)

## Used in
- recipe "Text that glows"
- recipe "Something that follows the mouse"
- recipe "Moves to the music"
- recipe "Outlines"
- recipe "Trails of light"
- recipe "A button that reacts"
- recipe "A key that lights it up"
- example "Volumes: a glowing ball inside a dark cloud"
- example "Volumes: a fire, and the smoke it leaves"
- example "Volumes: the fire in house colours"
- example "Hand Tracker: a light that you hold between your fingers"
- example "Face Tracker: lines of light on your face, brighter when you open your mouth"
