# Face Tracker: fire from your eyes, and from your mouth when you open it

Fire from your eyes, and from your mouth when you open it. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffirebreath
The graph as JSON: https://bbops.live/library/graphs/example-firebreath.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- facetracker: Face Tracker. Finds faces in a picture and gives their places as points.
- pointcode: Point Code. Your own lines of WGSL for every point, like a wrangle.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- convert: Convert. Turns one type into another.
- smoke: Smoke 2D. Smoke that wells up at "source", rises while it is warm, curls, and goes around "walls".
- math: Math. Combines two fields.
- rampgen: Ramp. One ramp, as a picture or as a map.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- hsv: HSV Adjust. Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as…
- blend: Blend. Lays b on top of a.
