# Burst from the click

A click starts the Envelope, and its blow goes into "pull" of the Point Force as a negative number, at the place you clicked: the points fly away from it, while "spin" turns them around it. The Falloff keeps the blow near the click, and the Point Target brings every point home again.

Open it: https://bbops.live/studio/?open=recipe%2FBurst%20from%20the%20click
The graph as JSON: https://bbops.live/library/graphs/recipe-burst-from-the-click.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- pointer: Pointer. The mouse or a finger as numbers.
- hold (× 2): Hold. Keeps a number until it is time for a new one.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
