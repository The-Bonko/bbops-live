# livingpaint: Living Paint
Shelf: Recipes

A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio). The paint flows, mixes as pigment, dries, fades, and branches can grow out of it. Wire points of your own into "points" (a Hand Tracker, a simulation) and they paint in the place of the swarm. Wire letters or a Shape into "stencil" and the swarm only paints in there. "painted" is 1 where there is paint, wet or dry: with it as the mask of a Blend the paint lies over a picture of your own, such as your camera, instead of on paper. Inside are a Brush or two, a Wet Paint, a Growth and a Light Cast: press I to see them, and "Make editable" to change more.

## In
- points (points): points that paint in the place of the swarm, each with its own size and colour
- stencil (mono) "mask": where the swarm (or your points) can paint: letters, a Shape
- flow (vector): a stream that moves what is wet, in pixels per second: the "flow" of a Noise
- every slider with a number, as "p:<name>", but count

## Out
- out (color)
- height (mono)
- wet (mono) "mask"
- painted (mono) "mask"

## Sliders (name = start value, range)
- who = "a swarm and the mouse" (one of a swarm and the mouse | a swarm, and the mouse drags | a swarm | the mouse): who paints. "The mouse drags": it takes along what is still wet, with a clean brush
- count = 6 (1 to 2000) [takes no wire]: how many brushes the swarm has
- size = 60 (1 to 1000): how wide the brushes are, in pixels on a canvas that is 1080 high
- wet = 0.7 (0 to 1): how much water is in the paint
- spread = 0.45 (0 to 1): how far wet paint creeps
- dry = 5 (0.1 to 600): seconds before it is dry
- fade = 25 (0 to 600): seconds before dry paint has gone again; 0 is never
- thick = 0.05 (0 to 1): how much body the paint has: 0 is watercolour, 1 is oil paint
- colours = "four" (one of four | only the last): whether the swarm paints with four colours or with one
- first = [0.17,0.24,0.86] (a list of 3): a colour of the swarm
- second = [0.72,0.62,0.98] (a list of 3): a colour of the swarm
- third = [0.78,0.92,0.2] (a list of 3): a colour of the swarm
- fourth = [0.09,0.1,0.2] (a list of 3): a colour of the swarm
- ink = [0.95,0.35,0.2] (a list of 3): the colour of the mouse
- grows = "off" (one of off | veins | moss | coral | frost): what grows out of the paint
- growing = 0.5 (0 to 1): how fast it grows

## Presets
- Oil: {"size":90,"count":5,"wet":0.45,"colours":"four","spread":0,"dry":14,"fade":0,"thick":0.95,"grows":"off"}
- Watercolour: {"size":70,"count":6,"wet":0.8,"colours":"four","spread":0.45,"dry":5,"fade":25,"thick":0.05,"grows":"off"}
- Ink: {"size":34,"count":4,"wet":1,"spread":0.8,"dry":6,"fade":16,"thick":0,"grows":"off","colours":"only the last"}
- Growing: {"size":80,"count":3,"wet":0.9,"colours":"four","spread":0.6,"dry":4,"fade":14,"thick":0,"grows":"veins","growing":0.45}

## Used in
- recipe "Paint with your hand in front of the camera"
- example "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches"
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "Hand Tracker: paint over yourself with your fingers"
- example "Hand Tracker: paint yourself onto the paper"
