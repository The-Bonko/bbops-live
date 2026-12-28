# Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text

Embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text. A demo of 20 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fworntype
The graph as JSON: https://bbops.live/library/graphs/example-worntype.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blur: Blur. Softens the input.
- heighttonormal: Height to Normal. Turns a height into a normal: which way every place of a relief faces.
- noise (× 4): Noise. Soft noise between 0 and 1.
- math (× 2): Math. Combines two fields.
- remap (× 2): Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- transform: Transform. Moves, turns and scales the input around the middle of the canvas.
- ramp (× 2): Colour ramp. Turns a value into a colour: 0 becomes the first colour, 1 the last, with up to six colours between them.
- blend (× 3): Blend. Lays b on top of a.
- colour (× 2): Colour. One colour, the same everywhere.
- lightcast: Light Cast. Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes,…
