# A skeleton of light

The Body Tracker gives your joints as points in the order of the lines of a body, and a Render Lines draws them. The Trail lets every move linger. Set "many" on the Body Tracker for more people.

Open it: https://bbops.live/studio/?open=recipe%2FA%20skeleton%20of%20light
The graph as JSON: https://bbops.live/library/graphs/recipe-a-skeleton-of-light.json

## Nodes
- camerain: Camera In. What the camera of this computer or phone sees, live.
- bodytracker: Body Tracker. Finds people in a picture: their joints as points, and "mask" is 1 where somebody stands, so a person can be cut out, pushed into smoke or…
- renderlines: Render Lines. Draws points as lines that run through them, from each point to the next.
- trail: Trail. Remembers what came in and lets it fade.
