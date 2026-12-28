# rainglass: Rain on Glass
Shelf: Recipes

Rain on a window in front of the picture, made of blocks: drops land and stay, and where the rain has made a drop heavy enough for the glass under it, it starts to run, each at a speed of its own. It takes up the water it runs through and the drops it meets, leaves a trail that breaks up into beads, and stops where the glass holds it. Every drop is a lens, and where the glass is dry it mists over. Inside are a Block for the glass with a Kernel for the weather, a Points block on a Peaks to Points with an Absorb, a Fuse and a Point Code for the drops, and a Render Points and a Kernel for the picture: press I to see them, and "Make editable" to let the drops run another way. Wire a Pointer glow into "wipe" to wipe the window.

## In
- source (color): what is seen through the glass
- wipe (mono) "mask": where the window is wiped: the mist goes and the drops are pushed aside. A Pointer glow, a Shape
- water (mono) "mask": where water is poured on the glass, as long as it is bright: a Brush, a Text
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- rain = 0.7 (0 to 10): how many drops land, per second on a square of 100 by 100 pixels
- size = 14.6 (1 to 100): the radius of the largest drops that land, in pixels. Where they come together they grow and run
- stick = 0.68 (0 to 1): how firmly the glass holds a drop: 0 lets even small drops run, 1 only the largest
- mist = 1.3 (0 to 20): how many tiny drops land, that stay where they are until a running drop takes them along
- bend = 0.27 (0 to 4): how strongly a drop bends the view: 1 is about water
- speed = 2.8 (0 to 4): how fast a running drop goes; a heavier drop always goes faster
- spread = 0.3 (0 to 1): how much the speed of one drop differs from that of another of the same size
- wander = 0.11 (0 to 1): how much a run curves: 0 is straight down
- trail = 1 (0 to 1): how much water a running drop leaves behind, in a trail that breaks up into beads
- dry = 21 (0.1 to 120): seconds before a thin trail of water has dried
- shine = 1.3 (0 to 2): how bright the highlight on a drop is, and the caustic on its other side
- fog = 1 (0 to 3): how misted the dry glass is: 0 is clear, 1 misted all over, above 1 denser mist
- blur = 20 (0 to 40): how blurred the picture is behind mist, in pixels
- regrow = 0.5 (0.1 to 120): seconds before wiped glass has misted over again
- seed = 1 (0 to 99): another seed, other drops

## Presets
- Rain: {}
- Drizzle: {"rain":0.5,"size":8,"stick":0.8,"mist":2.5,"fog":0.7}
- Downpour: {"rain":2.6,"size":19,"stick":0.45,"mist":0.6,"speed":3.4,"fog":0.4}
- Misted window: {"rain":0.15,"size":12,"mist":4,"fog":1.4,"blur":20,"regrow":8}

## Used in
- example "Rain on a window, made of blocks: drops are born on the peaks the rain makes"
