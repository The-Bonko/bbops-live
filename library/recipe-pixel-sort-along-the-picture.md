# Pixel sort along the picture

An Edge Flow says which way the lines of the photo run, and the Pixel Sort takes that as its "direction": every patch sorts its own way, so the streaks follow the bird. "directions" is how many ways there are, "smooth" of the Edge Flow how large the patches.

Open it: https://bbops.live/studio/?open=recipe%2FPixel%20sort%20along%20the%20picture
The graph as JSON: https://bbops.live/library/graphs/recipe-pixel-sort-along-the-picture.json

## Nodes
- image: Image. A picture as input: a file you choose, or an address.
- edgeflow: Edge Flow. The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing.
- pixelsort: Pixel Sort. Puts the pixels along a line in order of brightness, in every stretch that lies between "from" and "to": the bright parts of a picture…
