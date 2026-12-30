# Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips

Fireworks from your eyes, your mouth and your fingertips. A demo of 21 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffireworks
The graph as JSON: https://bbops.live/library/graphs/example-fireworks.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- facetracker: Face Tracker. Finds faces in a picture and gives their places as points.
- handtracker: Hand Tracker. Finds hands in a picture and gives their joints as points.
- pointcode (× 3): Point Code. Your own lines of WGSL for every point, like a wrangle.
- pointmerge (× 2): Merge Points. Two sets of points as one: first all of "points", then all of "more".
- modulate: Modulate. A number that moves by a rule, between "from" and "to": choose what it listens to (the clock, a click, the pointer, the sound, the wheel,…
- event: Event. The logic of events: up to four clicks come in (the "click" of a Button, a Pointer or a Point Buttons, a cue of a Director, a message of a…
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- pointsbegin (× 2): Points Begin. The start of a block for points: points that remember where they are.
- pointforce (× 2): Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointsend (× 2): Points End. The end of a block for points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- hsv: HSV Adjust. Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as…
- blend: Blend. Lays b on top of a.
