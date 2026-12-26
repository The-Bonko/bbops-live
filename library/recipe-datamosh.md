# Datamosh

The picture is kept in a block and never drawn anew: every step it is only pushed along the way the camera picture moves (an Optical Flow into a Warp), with a little of the real picture mixed in. So what moves drags the old picture with it, as a film with its key frames taken out. "amount" of the Blend is how fast it heals.

Open it: https://bbops.live/studio/?open=recipe%2FDatamosh
The graph as JSON: https://bbops.live/library/graphs/recipe-datamosh.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- opticalflow: Optical Flow. Says for every place of a film or a camera which way the picture moves there and how fast, in pixels a second.
- blockbegin: Block Begin. The start of a block.
- warp: Warp. Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.
- blend: Blend. Lays b on top of a.
- blockend: Block End. The end of a block.
