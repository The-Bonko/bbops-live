# Cloth

## Nodes (inputs -> outputs)
- shade: Shade (source, surface, surface2, surface3, surface4, depth, normal, behind, around, world, glow, smoke, thickness, roughMap, clearMap, reliefMap, camera, light, mask -> out color, depth mono, albedo color, emission color, position color, diffuse color, specular color, shadow color). Lights what has depth.
- pattern: Point Pattern (nothing -> out points). Makes points in a pattern.
- pointforce: Point Force (points, force, mask, volume -> out points). Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point ("force"), …
- holdtogether: Hold Together (points, shape, volume, mask, links -> out points, hangs value). Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair …
- pointgrab: Point Grab (points, pos, press, camera -> out points). Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- shapesheet: Shape to Sheet (distance, colour -> out points). Makes a closed skin of points out of a flat shape: a front and a back that are sewn together along the edge.
- rendersheet: Render Sheet (points, picture, camera -> out color, surface surface, depth mono, normal color). Draws a grid of points as one closed surface with a picture on it.
- cloth: Cloth (picture, gust, volume, camera, pos, press, around -> out color, points points, hangs value, depth mono). A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and pull.
- balloon: Balloon (shape, picture, gust, volume, camera, pos, press -> out color, points points, depth mono). Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape".
