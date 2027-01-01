# wetglass: Wet Glass
Shelf: Filter

Rain on a window in front of the picture: drops land and stay, and where enough water comes together a drop starts to run, each at a speed of its own. A running drop takes the drops it meets along, leaves a thin trail that breaks up into beads, and stops where the glass holds it until it is heavy enough again. Every drop is a lens that shows what is behind it, and where the glass is dry it mists over. Wire a Pointer glow into "wipe" to wipe the window with a finger: the water is pushed aside into a ridge. Wire a Brush or a Text into "water" to pour water on it. It remembers: the rain builds up as it plays.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (color): what is seen through the glass
- wipe (mono) "mask": where the window is wiped: the water is pushed aside and the mist goes, and comes back slowly. A Pointer glow, a Shape
- water (mono) "mask": where water is poured on the glass, as long as it is bright: a Brush, a Text
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)
- height (mono)
- wet (mono) "mask"

## Sliders (name = start value, range)
- rain = 0.7 (0 to 10): how many drops land, per second on a square of 100 by 100 pixels
- size = 14.6 (1 to 100): the radius of the largest drops that land, in pixels. Where they come together they grow and run
- mist = 1.3 (0 to 20): how many tiny drops land, that stay where they are until a running drop takes them along
- stick = 0.68 (0 to 1): how firmly the glass holds a drop: 0 lets even small drops run, 1 only the largest
- speed = 2.8 (0 to 4): how fast a running drop goes; a heavier drop always goes faster
- spread = 0.3 (0 to 1): how much the speed of one drop differs from that of another of the same size
- runs = 400 (0 to 512): how many drops can run at the same time, at most 512
- wander = 0.11 (0 to 1): how much a run curves: 0 is straight down
- tail = 0.5 (0 to 1): how far a running drop is drawn out behind it: the faster it runs, the longer its tail
- trail = 1 (0 to 1): how much water a running drop leaves behind, in a trail that breaks up into beads
- dry = 21 (0.1 to 120): seconds before a thin trail of water has dried
- seed = 1 (0 to 99): another seed, other drops
- bend = 0.27 (0 to 4): how strongly a drop bends the view: 1 is about water
- shine = 1.3 (0 to 2): how bright the highlight on a drop is, and the caustic on its other side
- fog = 1 (0 to 3): how misted the dry glass is: 0 is clear, 1 misted all over, above 1 denser mist
- blur = 20 (0 to 40): how blurred the picture is behind mist, in pixels
- regrow = 0.5 (0.1 to 120): seconds before wiped glass has misted over again
- grid = "fine" (one of fine | full | half): how fine the water is: "fine" is twice as fine as the grid of the canvas, "half" is cheap

## Used in (1, the recipes and the smallest first)
- example "Rain on a window: drops run, the glass mists over"
