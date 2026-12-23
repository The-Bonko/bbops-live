# Dry mud

The pieces between the cracks get a height: a Blur makes the cracks soft and a Remap turns them over, so a crack is low and a piece is high with a rounded edge. A Light Cast lights that relief, so every piece casts a shadow into the cracks. The Ramp gives every piece its own tint by its "id".

Open it: https://bbops.live/studio/?open=recipe%2FDry%20mud
The graph as JSON: https://bbops.live/library/graphs/recipe-dry-mud.json

## Nodes
- cracks: Cracks. Cracks that grow, and the pieces between them.
- blur: Blur. Softens the input.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- rampgen: Ramp. One ramp, as a picture or as a map.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
