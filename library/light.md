# light: As Light
Shelf: Adjust

Draws the input as light: every channel saturates softly by itself and adds to a dark page. On a light page it becomes ink, which keeps its hue and gets more opaque. "gain" is the brightness. Put it before the Output for a picture that glows.

## In
- source (color): the picture to draw as light
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- gain = 1 (0 to 4): brightness

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}
