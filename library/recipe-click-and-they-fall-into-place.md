# Click and they fall into place

Loose, the words drift on a stream. A click flips the Toggle, and the Point Target brings every word to its own place in a grid (its "mask" is the Toggle) while the same Toggle turns the stream off: the order takes over, instead of fighting the other forces. With "damping" about twice the root of "stiffness" they arrive without swinging. Another Point Pattern is another order.

Open it: https://bbops.live/studio/?open=recipe%2FClick%20and%20they%20fall%20into%20place
The graph as JSON: https://bbops.live/library/graphs/recipe-click-and-they-fall-into-place.json

## Nodes
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- pointsbegin: Points Begin. The start of a block for points: points that remember where they are.
- pointer: Pointer. The mouse or a finger as numbers.
- toggle: Toggle. Flips between 0 and 1 each time something happens.
- pointforce: Point Force. Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point…
- pattern: Point Pattern. Makes points in a pattern.
- pointtarget: Point Target. Brings every point to a place of its own, between Points Begin and Points End.
- pointsend: Points End. The end of a block for points.
- rendertype: Render Type. Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
