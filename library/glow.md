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
- exposure = 0.5 (0 to 10): how bright the glow is. A field wired into it is read at every pixel: a Falloff makes it glow only near a place
- falloff = 1.4 (0.3 to 2.5): below 1 the glow stays close to what shines, above 1 it spreads wide
- threshold = 0.5 (0 to 2): only what is brighter than this glows; 0 lets everything glow. A field wired into it is read at every pixel
- inner = [1,1,1] (a list of 3): tints the glow close to what shines
- outer = [1,1,1] (a list of 3): tints the glow far away
- blend = "add" (one of add | screen | glow only): add: the glow on top of the source. screen: the same, and it never clips. glow only: without the source
- grid = "half" (one of full | half | quarter): the resolution of the finest glow: "full" keeps a small glow around thin lines sharp (four times the work)

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (16, the recipes and the smallest first)
- recipe "Something that follows the mouse"
- recipe "Outlines"
- recipe "A button that reacts"
- recipe "A key that lights it up"
- recipe "Text that glows"
- recipe "Moves to the music"
- recipe "A slow ring of glowing points in 3D"
- recipe "Trails of light"
- example "A word in the air as a hologram"
- example "Face Tracker: lines of light on your face, brighter when you open your mouth"
- example "Volumes: a fire, and the smoke it leaves"
- example "Hand Tracker: a light that you hold between your fingers"
- and 4 more
