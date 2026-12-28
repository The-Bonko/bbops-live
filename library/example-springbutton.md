# Director: hover and click the button, it opens and springs back (a small state machine)

Hover and click the button, it opens and springs back (a small state machine). A demo of 10 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fspringbutton
The graph as JSON: https://bbops.live/library/graphs/example-springbutton.json

## Nodes
- shape (× 2): Shape. A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- button: Button. An area that feels the pointer, as a button.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- follow: Follow. A number that follows the number coming in, with a delay.
- colour (× 2): Colour. One colour, the same everywhere.
- mix: Mix. Blends from a to b.
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend: Blend. Lays b on top of a.
