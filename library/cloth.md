# cloth: Cloth
Shelf: Recipes

A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and pull. Pull too hard and its pins let go: it falls, and a new one is hung up. Wire what should be on it into "picture": a Text, a film, anything. Wire a hit or a level of sound into "gust" and the wind blows with it. With a shape in "volume" it lies over that. Inside are a grid of points in a Points block with a Hold Together, a Render Sheet, a Light and a Shade: press I to see them, and "Make editable" to change more.

## In
- picture (color): what is on it: a Text, a film, any picture. It takes the middle of the canvas, with the shape of the cloth; where that is clear there is a hole
- gust (mono): wind that comes and goes: 0 is none, 1 a hard gust, such as an Envelope on the kick of a song. "gusts" says how much it counts
- volume (volume): a shape it lies on or blows against: a Shape 3D, an Extrude. It stands in the same light
- camera (camera): a Camera to look through; without one you look straight from the front
- pos (vector): where the hand is that takes hold of it, from 0 to 1 over the canvas: a finger of a Hand Tracker. Without it that is the mouse
- press (mono): above 0.5 the hand holds on: the pinch of a Hand Tracker. Without it that is the button of the mouse
- around (color): what is all around, for its shine to mirror: a Studio Light, or a photo of a room all the way round
- every slider with a number, as "p:<name>", but flick, flicksize, reach, lift

## Out
- out (color)
- points (points)
- hangs (value)
- depth (mono) "depth"

## Sliders (name = start value, range)
- size = 78 (1 to 400): how high it is, in % of the canvas height
- x = 50 (-50 to 150): its middle, in % of the canvas width
- y = 50 (-50 to 150): its middle, in % of the canvas height
- wind = 2.85 (0 to 20): how hard the wind blows: 0 is still air
- weight = 0.6 (-4 to 6): how heavy it is; below 0 it floats up
- stiff = 0.3 (0 to 1): how well it resists folds: 0 is silk, 0.3 is cotton, 1 is cardboard
- shape = "poster 5:7" (one of poster 5:7 | wide 3:2 | square | banner 1:3): its width and height
- pins = "corners" (one of corners | top corners | top | left | none): where it is held: "corners" is a poster, "top" a curtain, "left" a flag. "none" lets it fall, lying flat, onto what is in "volume"; it then stays out of itself where it folds
- breaks = 0.08 (0 to 4): how hard you have to pull before a pin lets go: 0.03 is easy, 0.3 is hard, 0 is never
- grab = 45 (0 to 1000): how large the hand is that takes hold of it, in pixels: 0 is none
- way = 60 (-180 to 180): where the wind blows to, in degrees: 0 towards you, 90 to the right, 180 away from you
- gusts = 1 (0 to 10): how hard the wind of "gust" is
- stretch = 0 (0 to 1): how far it stretches: 0 is cloth, 1 is thin rubber
- flick = 0.25 (0 to 10) [takes no wire] [only when hand is held back, a tap flicks]: how hard a tap pushes the cloth: 0.25 sends a small wave, 1 makes the whole cloth billow
- flicksize = 12 (1 to 200) [takes no wire] [only when hand is held back, a tap flicks]: how large the place is that a tap pushes, in % of the canvas height
- hand = "free" (one of free | held back | held back, a tap flicks): "held back": the hand can pull the cloth only so far from where it took hold ("reach"), more and more stiffly, and it lifts what it holds as far as "lift" says. "held back, a tap flicks": a short tap without dragging also pushes the cloth under the finger, so a wave runs through it. Both are for the mouse or a finger on the screen. "free" goes wherever the pointer goes ("pos" too), and lifts more the larger "grab" is
- reach = 10 (0.5 to 100) [takes no wire] [only when hand is held back or held back, a tap flicks]: how far the hand can pull the cloth from where it took hold, in % of the canvas: beyond it, it gives less and less
- lift = 3 (-50 to 100) [takes no wire] [only when hand is held back or held back, a tap flicks]: how far towards you what the hand holds comes, in % of the canvas height
- wall = "on" (one of on | off): a wall behind it, that it hangs against and throws its shadow on
- light = -125 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above
- shine = 0.12 (0 to 5): how much it shines: 0 is cotton, 1 is silk

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"handedge":1,"smooth":"on","fold":1.5}

## Presets
- Poster: {}
- Flag: {"shape":"wide 3:2","pins":"left","size":56,"x":45,"wind":4.5,"way":80,"weight":0.3,"stiff":0.12,"wall":"off","breaks":0}
- Curtain: {"shape":"wide 3:2","pins":"top","size":95,"wind":2.7,"way":30,"weight":1,"stiff":0.05,"shine":0.5,"breaks":0}
- Banner: {"shape":"banner 1:3","pins":"top corners","size":94,"wind":2.65,"way":25,"weight":1.4,"stiff":0.45}
- Over a shape: {"shape":"square","pins":"none","size":90,"y":20,"wind":0,"weight":1,"stiff":0.1,"wall":"off"}

## Used in (3, the recipes and the smallest first)
- recipe "A poster you can pull off"
- example "Cloth: a striped cloth that falls over a ball, on lilac"
- example "Poster wall: pull a poster off, and the next one hangs there"
