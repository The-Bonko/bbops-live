# Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow

One Falloff read per pixel by a Warp, a Blur and a Glow. A demo of 8 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fnearthemouse
The graph as JSON: https://bbops.live/library/graphs/example-nearthemouse.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- falloff: Falloff. Says where something counts: 1 inside a shape, fading to 0 over "reach".
- noise: Noise. Soft noise between 0 and 1.
- warp: Warp. Shows the input pushed aside: at every place it looks up the input a bit further on, in the direction "by" gives.
- blur: Blur. Softens the input.
- ramp: Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- glow: Glow. The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
