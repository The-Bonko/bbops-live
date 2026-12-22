# A picture in dots

Ink dots lie where the photo is light, and the Contrast leaves its grey ground out. Choose your own picture in the Image.

Open it: https://bbops.live/studio/?open=recipe%2FA%20picture%20in%20dots
The graph as JSON: https://bbops.live/library/graphs/recipe-a-picture-in-dots.json

## Nodes
- image: Image. A picture as input: a file you choose, or an address.
- convert: Convert. Turns one type into another.
- contrast: Contrast. Pushes values away from "pivot" (above 1) or towards it (below 1): the light gets lighter and the dark darker.
- scatter: Scatter. Spreads points at random where the mask is: many where it is 1, none where it is 0.
- renderpoints: Render Points. Draws points as a picture: every point a dot of its own size and colour.
