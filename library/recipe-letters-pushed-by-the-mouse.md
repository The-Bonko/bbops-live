# Letters pushed by the mouse

Every letter is a point, and the Effector moves it away from the Pointer. "radius" of the Pointer says how near, "height" how far.

Open it: https://bbops.live/studio/?open=recipe%2FLetters%20pushed%20by%20the%20mouse
The graph as JSON: https://bbops.live/library/graphs/recipe-letters-pushed-by-the-mouse.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointer: Pointer. The mouse or a finger as numbers.
- effector: Point Effector. Changes points with pictures: each point reads the inputs at its own place.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
