# You, in front of the words

The Body Tracker finds you in the picture of the camera and gives a "mask" that is 1 where you stand. A Blend lays the camera over the words only there, so you stand in front of the type without a green screen. "edge" of the Body Tracker is how soft your outline is.

Open it: https://bbops.live/studio/?open=recipe%2FYou%2C%20in%20front%20of%20the%20words
The graph as JSON: https://bbops.live/library/graphs/recipe-you-in-front-of-the-words.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- bodytracker: Body Tracker. Finds people in a picture: their joints as points, and "mask" is 1 where somebody stands, so a person can be cut out, pushed into smoke or…
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
- blend: Blend. Lays b on top of a.
