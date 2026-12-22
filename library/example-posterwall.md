# Poster wall: pull a poster off, and the next one hangs there

Pull a poster off, and the next one hangs there. A demo of 16 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fposterwall
The graph as JSON: https://bbops.live/library/graphs/example-posterwall.json

## Nodes
- counter: Counter. Counts events: "add" is added each time something happens in "event" (see Toggle).
- colour (× 5): Colour. One colour, the same everywhere.
- text (× 3): Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- stripes: Line Pattern. Lines in five kinds, 1 on a line and 0 between: stripes, waves, a weave of strands that go over and under each other, and Truchet and a…
- mix (× 4): Mix. Blends from a to b.
- switch: Switch. Passes one of its inputs on: 0 is a, 1 is b, 2 is c, 3 is d.
- cloth: Cloth. A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and…
