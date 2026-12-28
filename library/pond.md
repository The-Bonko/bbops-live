# pond: Pond
Shelf: Recipes

A thin film of water over what lies under it, made of blocks: waves that run, bounce off the edges and fade. The pointer pushes the water where it moves, a press drops a stone, a slow rain keeps it alive, and anything wired into "push" makes waves where it is bright. Inside are a Block with a Kernel for one small step of the waves, and Kernels for its height and tilt, a Warp and a Kernel for what is seen through it: press I to see them, and "Make editable" to change them.

## In
- under (color): what lies under the water, seen through it
- push (mono): where something else pushes the water down, while it is bright (a mask that moves, a sound); a Math in front makes it push harder
- every slider with a number, as "p:<name>"

## Out
- out (color)
- height (mono)
- slope (vector) "direction"
- light (mono)

## Sliders (name = start value, range)
- speed = 30 (1 to 200): how fast a wave runs: % of the shorter side of the canvas a second
- fade = 2.5 (0.1 to 60): about how many seconds a wave takes to die away
- rain = 2 (0 to 60): how many drops fall by themselves a second; 0 none
- drag = 1 (0 to 10): how hard the pointer pushes the water where it moves; 0 not at all
- bend = 12 (0 to 100): how far what lies under the water is bent by its slope, in pixels
- edges = "bounce" (one of bounce | open): what a wave does at the edge of the canvas: it comes back, or it runs out
- when = "always" (one of always | pressed): the pointer pushes whenever it moves over the water, or only while it is pressed
- reach = 3 (0.2 to 30): how wide the push of the pointer is, in % of the shorter side
- stone = 1 (0 to 10): how deep the stone of a press goes; 0 drops none
- size = 3 (0.2 to 30): how wide the stone is, in % of the shorter side
- drop = 0.25 (0 to 5): how deep a drop of the rain goes
- dropsize = 1.2 (0.2 to 20): how wide a drop of the rain is, in % of the shorter side
- most = 20 (0 to 200): how far at most what lies under the water is bent, in pixels, so a steep crest does not tear it
- shine = 0.25 (0 to 2): how much lighter the water is where it tilts towards the light, and darker where it tilts away
- angle = 135 (-180 to 180): where the light comes from, in degrees (135: the top left)
- seed = 0 (0 to 99): another seed, the rain falls elsewhere

## Presets
- Pond: {}
- Still pool: {"rain":0,"fade":6,"speed":22}
- Shower: {"rain":9,"drop":0.12,"dropsize":0.7,"fade":1.2,"speed":45}

## Used in
- example "A photo under water that the hand stirs, made of blocks"
