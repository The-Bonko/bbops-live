# blur: Blur
Shelf: Filter

Softens the input. It keeps its result in a grid of its own, so it asks the input once per cell however wide it is. For a very wide blur choose half or quarter: that is faster and smoother. "drive" changes the radius per place.

## In
- source (any): what to soften
- drive (mono): how much of the radius, per place (see Drive)
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- radius = 12 (0 to 300): how soft, in pixels (or in % of the canvas: "unit"). A field wired into it is read at every pixel: a Falloff blurs only where it counts
- unit = "pixels" (one of pixels | %): what "radius" counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)
- drive = 1 (-2 to 2): how strongly "drive" steers the radius: 0 is off, 1 is radius times drive, negative turns it around
- grid = "full" (one of auto | fine | full | half | quarter): the resolution it blurs at; "fine" is twice as sharp as the canvas grid, for a small blur over letters or thin lines (four times the work). "auto" is fine for a small blur over letters and full otherwise

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"grid":"auto","fieldat":"each"}

## Used in (9, the recipes and the smallest first)
- recipe "Highpass"
- recipe "Dry mud"
- recipe "Letters that melt together"
- example "The music as a landscape of lines"
- example "HTML: an info panel of your own HTML and CSS, on a living ground"
- example "Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow"
- example "Light: cut shapes under a lamp that follows the pointer"
- example "Pour: orange and lime liquid that pours over two lavender letters and runs off them in thin threads, on ink"
- example "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text"
