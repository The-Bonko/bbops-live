# smoke3d: Smoke 3D
Shelf: Volume

Smoke that moves in space: it wells up in the volume wired into "source" (a Shape 3D, letters from an Extrude, Points to Volume), rises, curls and fades. A source that moves takes the air along. Wire a Volume Render behind it, with the same box (the tab Box). Give "amount" keys to stop the smoke, and "speed" keys to freeze it while a Camera moves around it. It is worked out step by step, so its memory grows with "resolution": 128 has eight times the cells of 64.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (volume): where smoke comes from
- world (volume): solid shapes the smoke flows around. One that moves pushes the smoke along. Make them at least two cells thick (see "resolution"), or smoke leaks through. Give the Volume Render the same in its "world" for the shadows
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (volume)

## Sliders (name = start value, range)
- amount = 9 (0 to 100): how much smoke the source gives, per second. 0 stops it; the smoke that is there goes on
- rise = 1100 (-6000 to 6000): how hard smoke rises; below 0 it sinks, like fog
- curl = 3 (0 to 20): how much it curls: keeps the small whirls alive that the cells would wipe out
- fade = 5 (0.1 to 600): seconds before it has faded
- push = 1 (0 to 2): how much a source that moves takes the air along with it
- eddies = 700 (0 to 8000): how hard the air around the smoke is stirred; 0 is still air
- scale = 12 (1 to 200): how large those eddies are, in % of the canvas height
- drag = 0.2 (0 to 10): how quickly the flow comes to rest
- speed = 1 (0 to 2): how fast time goes for the smoke: 0 freezes it
- seed = 0 (0 to 1000): another number gives other eddies
- layers = "1" (one of 1 | 2 | 3): how many sizes of eddies on top of each other, each half as large and half as strong: more gives finer turbulence
- pressure = "plain" (one of plain | two sizes | pyramid): how the pressure is found, which is most of the work. "plain": every round on the grid itself. "two sizes": most rounds on a grid twice as coarse, which reaches further for an eighth of the work, and a few on the grid itself: several times faster. "pyramid": the same on every size down to a few cells, so the whole box answers in one step: the fastest, and the one that holds large slow masses together best. Take it for 128 cells and more
- carry = "soft" (one of soft | crisp): how the smoke is carried along the flow. "soft" smears whirls and fine shapes out within seconds; "crisp" looks back at what the carrying lost and puts it back, so whirls keep rolling and edges stay sharp (one more pass and one more grid)
- heat = "off" (one of off | on): keeps how hot the smoke is, in a grid of its own: new smoke is hot, it cools as it goes, and hot smoke rises harder. A Volume Render makes hot smoke glow (its tab Glow)
- warmth = 1 (0 to 10): how hot the source is. 1 glows in the "glow colour" of a Volume Render, above 1 it goes towards white
- cool = 1.2 (0.05 to 120): seconds before the heat is gone: short keeps the glow at the source, like a flame; long lets all the smoke glow
- lift = 1500 (-6000 to 12000): how hard heat rises, on top of "rise": a flame shoots up and the smoke it leaves slows down as it cools
- tint = "plain" (one of plain | source): "source": the smoke takes the colour of the shape it comes from (the "color" of a Shape 3D), carries it along and mixes it where two smokes meet. A Volume Render shows it
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128 | 192 | 256): how many cells the box has each way: more is sharper, and eight times the work for twice the number. Past 192 it is render only: the studio plays 192 on target Render, a render works it out in full (another size is another smoke, so the proxy differs)
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

## Used in (3, the recipes and the smallest first)
- example "Volumes: a fire, and the smoke it leaves"
- example "Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along"
- example "Volumes: a glowing ball inside a dark cloud"
