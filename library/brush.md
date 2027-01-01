# brush: Brush
Shelf: Simulate

Draws the way that points go, as strokes of a brush with hairs: thin where it is fast, and drier the further it goes. With nothing wired in, the mouse or a finger is the brush (switch on Play in the studio, and drag on the canvas). Points in a Points block, a Hand Tracker or a point that an Oscillator moves draw too. "out" are the strokes as they stay on the canvas; wire it into a Wet Paint and the paint flows and dries.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- points (points): the points that draw, each with its size and colour. A point with size 0 is a brush that is lifted. Nothing wired: the mouse or a finger
- every slider with a number, as "p:<name>"

## Out
- out (color)
- fresh (color)
- push (vector) "flow"

## Sliders (name = start value, range)
- draws = "pressed" (one of pressed | always): when the mouse draws: only while it is pressed, or always when it is over the canvas
- size = 40 (1 to 1000): how wide the brush is, in pixels
- colour = [0.1,0.12,0.2] (a list of 3): the colour of the paint
- pressure = 0.6 (0 to 1): how much the pressure of a pen or a finger changes the width: a harder press is wider. A mouse gives half, which is the width you set
- load = 0.4 (0 to 1): how much the pressure changes how much paint is laid: a light press gives thin paint (into a Wet Paint: little water). A mouse gives the full amount
- scale = 1 (0 to 100): makes the brush of every point larger or smaller
- stays = 0 (0 to 120): seconds before a stroke in "out" has faded; 0 is never
- clear = 0 (0 to 1): wipes the strokes of "out" away while it is above 0.5: wire the "held" of a Key into it
- swift = 0.4 (0 to 4): how much thinner a fast stroke is
- tip = 0.8 (0 to 10): how long the thin start of a stroke is, in times its width
- steady = 0.25 (0 to 3): a steady hand: the brush follows a little later and rounds off what shakes
- hairs = 0.5 (0 to 1): how much you see the separate hairs: 0 is a felt pen
- fine = 14 (1 to 80): how many hairs there are beside each other
- dry = 0.35 (0 to 1): how dry the brush gets: at 1 hardly a hair gives paint at the end
- reach = 30 (0.5 to 1000): after how many times its own width it is that dry
- grid = "fine" (one of fine | full | half): how fine it draws: "fine" is twice as fine as the grid of the canvas

## Presets
- Felt pen: {"hairs":0,"dry":0,"swift":0,"tip":0}
- Signature: {"size":14,"hairs":0.1,"dry":0,"swift":1.6,"tip":3,"steady":0.5}
- Chalk: {"size":34,"hairs":0.9,"fine":40,"dry":0.7,"reach":4,"swift":0.1,"tip":0}
- Wide brush: {"size":120,"hairs":0.8,"fine":22,"dry":0.6,"reach":8}

## Used in (3, the recipes and the smallest first)
- recipe "Paint with the mouse"
- recipe "How much is painted"
- example "A game of the effect itself: paint 80% of the wall in 20 seconds, then click to play again; the best stays"
