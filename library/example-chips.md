# A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them

One Chip, three times, each with its own label and its own state, and a title that hears them. A demo of 11 nodes: open it in the studio to take it apart.

Open it: https://bbops.live/studio/?open=example%2Fchips
The graph as JSON: https://bbops.live/library/graphs/example-chips.json

## Nodes
- layout: Layout. Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself.
- comp (× 3): Comp. Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- director: Director. Says which state a project is in, and when it goes to another: the states have names (home, smoke, water), and a cue is a line such as…
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- colour: Colour. One colour, the same everywhere.
- blend (× 4): Blend. Lays b on top of a.
