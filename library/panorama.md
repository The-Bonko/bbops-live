# panorama: Panorama
Shelf: Light

Shows a panorama through a Camera: the surroundings as a backdrop. A panorama is one picture of all that is around: its width is once around, its middle row the horizon, its top straight up. Wire the same panorama into "around" of a Shade to mirror it, and this node into "behind" of that Shade to see it bent through what is clear. Without a Camera you look straight ahead.

## In
- source (color): the panorama: an Image, a Ramp, a Kernel
- camera (camera): the Camera to look through; nothing wired: the camera of the project, or straight ahead
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- turn = 0 (-180 to 180): turns the surroundings around you, in degrees. Give "around" of the Shade the same turn with a Transform that shifts the panorama sideways
