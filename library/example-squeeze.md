# Squeeze: balloon letters that swell and press each other out of shape

Balloon letters that swell and press each other out of shape. A demo of 3 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fsqueeze
The graph as JSON: https://bbops.live/library/graphs/example-squeeze.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- lfo: Oscillator. A number that goes up and down between "min" and "max", again and again.
- balloon: Balloon. Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape".
