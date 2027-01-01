# ascii: ASCII
Shelf: Filter

Draws a picture as letters, one for every cell: a dense one where it is bright, an empty one where it is dark. The letters are a small font of the node itself (a ramp from " " to "@", blocks, or dots), so the node needs nothing else. For real text in your own font use a Text with Render Type instead.

## In
- source (color): the picture to draw as letters
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- size = 14 (4 to 120): the height of a cell, in pixels. It is a little narrower than high
- set = "classic" (one of classic | blocks | dots): "classic" is the ramp " .:-=+*#%@", "blocks" is five fillings from empty to full, "dots" a dot that grows
- colour = "cell" (one of cell | ink): "cell": every letter has the colour of the picture under it. "ink": all letters have the colour of "ink"
- ink = [0.85,1,0.7] (a list of 3): the colour of the letters when "colour" is "ink"
- paper = "none" (one of none | colour | cell): what is behind the letters: nothing, the colour "ground", or a dark version of the cell colour
- ground = [0.04,0.05,0.06] (a list of 3): the colour behind the letters
- contrast = 1.2 (0.2 to 4): above 1 the letters change faster from empty to dense
- gamma = 1 (0.2 to 3): above 1 makes the picture darker before it is turned into letters
- invert = "off" (one of off | on): "on": dense letters where it is dark

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (1, the recipes and the smallest first)
- recipe "A picture as letters"
