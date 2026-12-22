# heighttonormal: Height to Normal
Shelf: Filter

Turns a height into a normal: which way every place of a relief faces. White is high. Wire a Noise, a Shape with a Blur or any grey picture into it, and what comes out into "normal" of a Shade, a Surface or a Light Cast. That is for a flat picture. To put a relief on a shape in space, wire the height itself into "reliefMap" of a Surface or a Shade: a normal takes the place of that of the shape.

## In
- height (mono): how high every place stands, from 0 to 1
- every slider with a number, as "p:<name>"

## Out
- out (color) "normal"

## Sliders (name = start value, range)
- relief = 30 (-1000 to 1000): how high white stands above black, in pixels: more is steeper. Below 0 white goes in
- reach = 3 (0.5 to 60): how far apart it compares, in pixels: more is smoother, and loses small shapes
