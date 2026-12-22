# depthcomposite: Depth Composite
Shelf: Combine

Puts two pictures with a depth together: at every place the nearest one covers the other. Use the same Camera for both. The depth that comes out fits the next Depth Composite or a Shade.

## In
- a (color): the first picture
- depthA (mono) "depth": how far the first picture is, in pixels. Nothing wired: behind everything
- b (color): the second picture
- depthB (mono) "depth": how far the second picture is, in pixels. Nothing wired: behind everything

## Out
- out (color)
- depth (mono) "depth"
