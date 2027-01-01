# weathering: Weathering
Shelf: Recipes

Rust that starts at the edges of a shape and runs down it in streaks, lit. Wire the shape into "volume": a Mesh In, a Shape 3D, an Extrude; a floor goes into "world". It grows with the time; "age" says how far. "layer" is the mask of the rust, for a look of your own; "surface" goes into a Shade of your own. Inside are a Surface Flow, a Surface Filter, a Volume Surface, a Blend, a Surface, a Light and a Shade: press I to see them, and "Make editable" to change more.

## In
- volume (volume): the shape that rusts: a Mesh In, a Shape 3D, an Extrude
- world (volume): what stands around it and does not rust, such as a floor: it is lit and throws shadows with it
- camera (camera): a Camera to look through; without one you look straight from the front
- light (light): more lamps, beside its own
- every slider with a number, as "p:<name>"

## Out
- out (color)
- surface (surface)
- layer (mono) "mask"

## Sliders (name = start value, range)
- length = 260 (1 to 4000): how far the streaks run down, in pixels
- speed = 90 (0 to 2000): how fast it runs down, in pixels a second
- amount = 0.4 (0 to 1): how much of the edges starts to rust
- spots = 30 (1 to 2000): how large the patches of rust are, in pixels
- soft = 4 (0 to 100): how soft the rust is at its edges, in pixels
- from = "edges" (one of edges | top | hollows): where it starts: the ridges, what faces up, or the corners
- colour = [0.42,0.16,0.06] (a list of 3): the colour of the rust
- light = -35 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from behind, 90 from the front
- strength = 2.5 (0 to 10): how bright the light is

## Presets
- Rust streaks: {"from":"edges","length":420,"speed":120,"amount":0.3,"spots":14,"soft":4}
- Old iron: {"from":"edges","length":60,"speed":40,"amount":0.75,"spots":18,"soft":6}
- Washed down: {"from":"top","length":300,"speed":80,"amount":0.5,"spots":8,"soft":2}
- In the corners: {"from":"hollows","length":120,"speed":50,"amount":0.7,"spots":40,"soft":8}

## Used in (1, the recipes and the smallest first)
- example "Weathering: iron letters that rust while you look"
