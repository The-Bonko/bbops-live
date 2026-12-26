# It rests, and wakes when touched

The words drift on a stream (Point Noise) and away from the mouse (Point Force on the flow of the Pointer). An Envelope on the seconds since the last click is the heat: a click warms it to 1, and it cools to 0 over "release". Warm, the stream pushes and the drag of the Points End is light; cold, the stream is off and the drag heavy, so everything comes to a real rest.

Open it: https://bbops.live/studio/?open=recipe%2FIt%20rests%2C%20and%20wakes%20when%20touched
The graph as JSON: https://bbops.live/library/graphs/recipe-it-rests-and-wakes-when-touched.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointer: Pointer. The mouse or a finger as numbers.
- envelope: Envelope. Shapes the seconds since something happened into a pulse: it rises in "attack" seconds, stays for "hold", and dies away in "release".
- pointforce (× 2): Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pointrelax: Point Relax. Keeps points apart: every point moves away from the points that are closer to it than "distance".
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
