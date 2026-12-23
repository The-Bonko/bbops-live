# balloon: Balloon
Shelf: Recipes

Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape". The skin hardly stretches, so it folds along the seam as foil does. "round" makes the skin rounder by itself, for rubber and for a ball. In Play you can take hold of it with the mouse and pull. Every loose part, such as a letter, moves by itself, bumps into the others (on Desktop and in a Render, see "pieces") and goes back to its place. Inside are a Shape to Sheet, a Points block with a Hold Together, a Render Sheet, a Light and a Shade: press I to see them, and "Make editable" to change more.

## In
- shape (mono) "mask": what is blown up: a Text, a Shape, any mask. Leave a little room at the edge of the canvas
- picture (color): what is printed on it, over all of the canvas. It is multiplied by "colour"
- gust (mono): wind that comes and goes: 0 is none, 1 a hard gust, such as an Envelope on the kick of a song
- volume (volume): a shape it lies on or bumps into: a Shape 3D, an Extrude. It stands in the same light
- camera (camera): a Camera to look through; without one you look straight from the front
- pos (vector): where the hand is that takes hold of it, from 0 to 1 over the canvas. Without it that is the mouse
- press (mono): above 0.5 the hand holds on: the pinch of a Hand Tracker. Without it that is the button of the mouse
- every slider with a number, as "p:<name>"

## Out
- out (color)
- points (points)
- depth (mono) "depth"

## Sliders (name = start value, range)
- pressure = 4 (-2 to 20): how hard it is blown up: 0 is empty, 1 is soft, 5 is tight. Wire a beat into it and it breathes
- round = 0.1 (0 to 1): how round its skin is by itself: 0 is two flat pieces of foil, 1 a body without folds
- thick = 6 (0.1 to 100): for "round": how far from the edge it goes on getting thicker, in % of the canvas height. For a circle with its own radius here it is a ball
- stretch = 0.3 (0 to 1): how much the skin gives: 0 is foil that keeps its size and folds along the seam, 0.7 is rubber that blows up round and full
- wind = 2.15 (0 to 10): how hard the wind blows: 0 is still air
- finish = "foil" (one of foil | rubber | matt): what it is made of: shiny foil, rubber, or matt
- colour = [1,0.36,0.58] (a list of 3): its colour
- stay = 40 (0 to 400): how strongly every part goes back to its place: 0 lets it float away
- weight = 0 (-4 to 6): how heavy it is; below 0 it goes up, as with helium
- calm = 2.5 (0 to 20): how soon it comes to rest
- stiff = 0.05 (0 to 1): how well its skin resists folds: 0 is thin foil with small folds, 0.4 is a thick skin
- pieces = "auto" (one of auto | collide | pass): "collide": loose parts, such as the letters of a word, bump into each other. "pass" lets them go through each other, and costs about half. "auto" collides on Desktop and in a Render, and passes on Web, where a phone has no room for it
- facing = "free" (one of free | front): "front": every part keeps facing you and keeps its shape under a weight. It can move and turn in the picture, and not tip over or go in front of another, so letters that fall lie on each other and can still be read. Use it with "room" on "closed" and "pieces" on "collide"
- room = "open" (one of open | closed): "closed": the canvas is a box, with a floor, sides, a ceiling, and a pane of glass close behind and in front that you do not see, so a letter can turn and tumble but not lie down. With "stay" at 0 the balloons fall (or rise, with "weight" below 0), lie against each other and press each other out of shape. For a heap of letters you can read, also set "facing" to "front"
- wall = "on" (one of on | off): a wall behind it, that it throws its shadow on
- wallcolour = [0.16,0.17,0.34] (a list of 3): the colour of the wall
- reflect = 1 (0 to 1): how much of the colour of the wall shows in the skin, as foil mirrors the room it hangs in: 0 is none
- light = -120 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above

## Presets
- Foil: {}
- Full: {"finish":"rubber","stretch":0.8,"pressure":6,"round":0.3,"stiff":0.2}
- Rubber: {"finish":"rubber","round":0.4,"stretch":0.65,"pressure":4,"stiff":0.25}
- Ball: {"finish":"rubber","round":1,"thick":25,"pressure":5,"stretch":0.3,"stiff":0.2,"pieces":"pass"}
- Letting go: {"stay":3,"wind":2.6,"calm":1.5}

## Used in
- recipe "Foil balloon letters"
- example "Letters as foil balloons: pull at them"
- example "A round balloon that the wind plays with"
- example "Squeeze: balloon letters that swell and press each other out of shape"
- example "Heap: balloon letters that fall and lie on each other"
