# Blend Space: four worlds around a quiet middle, and the pointer goes to one tile by tile

Four worlds around a quiet middle, and the pointer goes to one tile by tile. A demo of 9 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fworlds
The graph as JSON: https://bbops.live/library/graphs/example-worlds.json

## Nodes
- pointer: Pointer. The mouse or a finger as numbers.
- blendspace: Blend Space. States as points on a plane, and where "pos" is, a weight for each: together always 1.
- comp (× 5): Comp. Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- tiles: Tile Pattern. Tiles in nine layouts: 1 inside a tile and 0 in the gaps.
- scenes: Scenes. Shows one scene out of up to 8 and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene.
