# canvas: Canvas
Shelf: Generate

The size of the canvas as numbers: "width" and "height" in pixels (the pixels the other sliders count in), "aspect" is the width over the height (above 1 is wide, below 1 is a phone upright), "short" and "long" are the shorter and the longer side in pixels, and "portrait" is 1 when the canvas is taller than it is wide. Wire one into a slider, with a Math or a "range" on the wire in between, so a tile, a gap or a word follows the canvas. For one slider "unit: %" often does it already.

## In
- nothing

## Out
- width (value)
- height (value)
- aspect (value)
- short (value)
- long (value)
- portrait (value)

## Used in (3, the recipes and the smallest first)
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
