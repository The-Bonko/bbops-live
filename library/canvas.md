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

## Used in
- example "Hand Tracker: paint in the air with your fingers, or with the mouse"
- example "Hand Tracker: paint over yourself with your fingers"
- example "Hand Tracker: paint yourself onto the paper"
