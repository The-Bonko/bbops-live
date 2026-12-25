# map: Map
Shelf: Light
Write "version": 2 beside its "type"

Lays a texture on a surface, so it stays in place when the camera moves. Wire a texture into "source" (a Noise, Tiles, an Image), and the "surface" of a Volume Surface, a Render Points or a Fluid Surface into "surface". What comes out goes into "roughMap", "clearMap" or "reliefMap" of a Shade or a Surface, or with a Ramp behind it into "source" of a Surface for its colours. Without a Map a texture sticks to the screen. It moves and turns with a Shape 3D or an Extrude, also inside a Volume Combine; on points or a fluid it lies in the world. A Noise, Tiles or Checkerboard goes on for ever. A picture that is kept (an Image, a Blur, a Cache) ends at the edge of the canvas: make "size" large enough for the shape to fit in it.

## In
- source (any): the texture, as it looks in the canvas
- surface (surface): the surface it lies on: the "surface" of a Volume Surface, a Render Points or a Fluid Surface. With several surfaces in one Shade, give each a Map and a Surface of its own. Nothing wired: the texture lies in the canvas
- camera (camera): the Camera the surface is seen through. Nothing wired: the one that surface has itself
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- attach = "object" (one of object | world): "object": the texture moves and turns with the shape it lies on (a Shape 3D or an Extrude, through a Volume Surface); where a shape has no space of its own it lies in the world. "world": it stays where it is in the world, and a shape that moves goes through it
- projection = "triplanar" (one of triplanar | front | top | side): from where the texture is laid on it. "triplanar": from the front, the top and the side at once, each where the surface faces that way, so nothing is stretched. "front", "top" and "side": straight through from one side, for a picture or a logo; it stretches where the surface turns away
- size = 1 (0.01 to 100): how large the texture is: at 1 as large as in the canvas, at 2 twice as large
- blend = 4 (1 to 64): how the three sides run into each other: low is wide and soft, high is a sharp seam
- filter = "off" (one of off | pixel): "pixel": where one pixel covers more than a cell of the texture (far off, or a small "size"), four places of it are averaged, so a fine pattern does not flicker or shimmer as the camera or the shape moves. Up close it is the same as "off". It costs up to four times the texture there
- x = 50 (-1000 to 1000): where the middle of the texture lies, in % of the canvas width, as on a Shape 3D or out of a Screen to 3D: 50 is the middle (on the object: the middle of the shape)
- y = 50 (-1000 to 1000): the same from top to bottom, in % of the canvas height: 50 is the middle
- z = 0 (-1000 to 1000): moves it towards you, in % of the canvas height
- counts = "edge" (one of edge | middle): only on a Map of an older project. "middle": x and y count from the middle, both in % of the canvas height, as they did there. "edge": as on every other node, with 50 in the middle

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"filter":"pixel"}

## Used in
- example "Displace: a ball becomes a rock, in three steps"
- example "Masks: worn paint and dust on a gear"
