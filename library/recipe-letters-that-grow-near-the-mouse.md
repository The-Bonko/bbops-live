# Letters that grow near the mouse

Every letter is a point, and the Effector sets its size by the glow of the Pointer: the Text is drawn at its largest, and the Remap keeps a letter far from the mouse at "toLow" of that (0.4) and one under it whole. "radius" of the Pointer says how near. The letters shrink back when the mouse goes.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20that%20grow%20near%20the%20mouse
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-that-grow-near-the-mouse.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- remap: Remap. Moves a range of values to another: "from low" becomes "to low" and "from high" becomes "to high", with everything between in proportion.
- effector: Point Effector. Changes points with pictures: each point reads the inputs at its own place.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
