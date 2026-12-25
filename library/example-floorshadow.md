# Points: a soft shadow on the floor under them

A soft shadow on the floor under them. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Ffloorshadow
The graph as JSON: https://bbops.live/library/graphs/example-floorshadow.json

## Nodes
- pattern: Point Pattern. Makes points in a pattern.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- cameraview: Camera. A camera to look through, apart from the points: wire it into the "camera" input of a Render Points.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
- floorshadow: Floor Shadow. The soft shadow of points on a floor under them or on a wall behind them, as a picture with its alpha.
- colour: Colour. One colour, the same everywhere.
- blend (× 2): Blend. Lays b on top of a.
