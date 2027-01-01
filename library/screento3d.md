# screento3d: Screen to 3D
Shelf: Points

Where a place on the screen lies in space: a ray from the Camera through "pos", and where it lands. Wire the "pos" of a Pointer or a Hand Tracker into it, and "x", "y" and "z" into the sliders of the same name of a Light, a Shape 3D or a Point Target (px, py and pz of a Point Force): that then stays under the pointer, however the Camera stands. "on" says where it lands: on a plane that faces the camera, on a level floor, or on what is seen there.

## In
- pos (vector): the place on the screen, 0 to 1 (y downwards: the "pos" of a Pointer). Nothing wired: the middle
- camera (camera): the Camera you look through; nothing wired: the one the depth was made with, or the camera of the project, or straight from the front
- depth (mono): for "what is there": the "depth" of a Render Points or a Volume Render. What follows the pointer must not be in it itself, or it climbs towards the camera
- every slider with a number, as "p:<name>"

## Out
- x (value)
- y (value)
- z (value)
- hit (value)

## Sliders (name = start value, range)
- on = "facing plane" (one of facing plane | floor | what is there): "facing plane": a plane through the middle of the space that faces the camera. "floor": a level plane, for a Camera that looks down on it. "what is there": the surface that is seen at that place, from "depth"
- nearer = 0 (-1000 to 1000): moves the plane towards the camera, in % of the canvas height
- height = 100 (-1000 to 1000): where the floor lies, in % of the canvas height, like the y of a shape: 100 is the bottom of the canvas, 50 the middle

## Used in (1, the recipes and the smallest first)
- example "Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer"
