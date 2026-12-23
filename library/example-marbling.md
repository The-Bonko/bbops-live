# Marbling: drops of ink that push each other into rings, combed by hand

Drops of ink that push each other into rings, combed by hand. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fmarbling
The graph as JSON: https://bbops.live/library/graphs/example-marbling.json

## Nodes
- colour: Colour. One colour, the same everywhere.
- blockbegin: Block Begin. The start of a block.
- noise: Noise. Soft noise between 0 and 1.
- warp: Warp. Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.
- inkcomb: Ink Comb. The pointer pulls colour along the way it moves, most on its own line and less further away, as a stylus pulled through ink on water.
- inkdrop: Ink Drop. A drop of colour falls and grows, and pushes what is around it outward, keeping its area: an older drop becomes a thin ring around the new…
- colorregions (× 2): Color Regions. Snaps every place to the nearest pair of colours of a palette, so a blur between two colours becomes the edge between them, and nothing in…
- blockend: Block End. The end of a block.
