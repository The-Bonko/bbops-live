# lens: Lens
Shelf: Recipes

Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke. Wire the picture into "picture" and any wire of the graph into "under" (a mask, a direction, a colour); around the window you see the picture. Inside are a Pointer, a Falloff around it, a Mix and a Kernel for the rim. "strength" at 0 is the picture as it came. "lens" is the window itself, as a mask.

## In
- picture (color): what you see around the window
- under (any): what you see through it: any wire of the graph
- every slider with a number, as "p:<name>"

## Out
- out (color)
- lens (mono) "mask"

## Sliders (name = start value, range)
- size = 24 (1 to 100): how wide the window is, in % of the canvas height
- soft = 10 (1 to 300): pixels over which the window fades into the picture
- strength = 1 (0 to 1): how much of "under" shows in the window: 0 is no window
- rim = 0.8 (0 to 1): how strong the thin ring around the window is
- colour = [0.867,1,0.459] (a list of 3): the colour of the ring

## Used in (9, the recipes and the smallest first)
- example "Hair that swings, and the mouse combs it"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Rubber: rings of words that you pull open"
- example "Smoke: light smoke that rises around two lime shapes, on deep green"
- example "Rays: a gold ring in a photo studio"
- example "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Dispersion: a gem that splits light into a rainbow"
- example "Goop: balls that melt into each other"
