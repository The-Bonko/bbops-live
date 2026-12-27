# Wandering spots

A few points by chance walk in straight lines (Point Noise "lines", "snap" 4 ways), Points to Field makes soft spots of them, Mono to SDF the distance to their edge, and a Falloff fades from there over "reach". Turn on Rings on the Falloff for ripples around them; wire the Falloff into a mask to make anything happen only near the spots.

Open it: https://bbops.live/studio/?open=recipe%2FWandering%20spots
The graph as JSON: https://bbops.live/library/graphs/recipe-wandering-spots.json

## Nodes
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- pointnoise: Point Noise. A noise in space, read at the place of each point (x, y and z) without a picture in between, so points at another depth read something else.
- pointfield: Points to Field. Turns points back into pictures that other nodes can read: "density" is how many points are near each place, "velocity" is the speed they…
- monosdf: Mono to SDF. The distance to the edge of a shape, in pixels, negative inside: where a mono is above "threshold" is inside.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
