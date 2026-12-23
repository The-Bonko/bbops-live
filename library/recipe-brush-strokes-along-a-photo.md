# Brush strokes along a photo

An Edge Flow reads which way the lines of the photo run, also between them. The Vector Blur on "stream" smears the photo along that, round the bends: strokes that follow the picture. "length" is how long a stroke is, "smooth" how calm the strokes lie.

Open it: https://bbops.live/studio/?open=recipe%2FBrush%20strokes%20along%20a%20photo
The graph as JSON: https://bbops.live/library/graphs/recipe-brush-strokes-along-a-photo.json

## Nodes
- image: Image. A picture as input: a file you choose, or an address.
- edgeflow: Edge Flow. The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing.
- vectorblur: Vector Blur. Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open.
