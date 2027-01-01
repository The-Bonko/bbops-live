# layout: Layout
Shelf: Utility

Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself. Pull a border, click a mask for what can be done with it, or drag it to the side of another one. A Text, Shape, Image, Film In, Camera In or Comp stands in a mask ("in"): drag it there from its node or from the list in this panel. Every place and size of that node is then a part of the mask, so everything that depends on the shape of the screen is in this one node. A mask can be smaller than its place, and a detail lies over the others, held to a corner of a mask or of the canvas at a fixed distance: a logo, a link, a small animation. A name that is there more than once is repeated: what stands in "card" shows in every card, and in the panel of that node each copy can get values of its own. The masks can move (Motion): they push each other aside, or flow through the picture, and always share the space between them. The output "field" is what pushes them, as a picture: light where they grow. So particles, light, letters and colours can answer to it too. A second arrangement for a tall screen says only what is different there: choose a tall format and drag. The masks glide from one to the other. A third one for a tablet lies between them ("tablet"): choose a 4:3 format and drag. The masks are material as well: the output "mask" is 1 inside them (what smoke goes around, where particles may fall), "points" is a point in the middle of each, as large as fits, with its "width" and "height" in pixels beside it, and "x", "y", "width" and "height" fit the sliders of a Shape or a Light. "about" says which mask they are of. It is all kept as text, one mask a line, for exact numbers and for copying.

## In
- nothing
- the sliders arrange, flow, push, pushx, pushy, reach, uneven, swell, as "p:<name>"

## Out
- mask (mono) "mask"
- points (points)
- x (value)
- y (value)
- width (value)
- height (value)
- field (mono)

## Sliders (name = start value, range)
- rows = "row\n  column 1\n    title 2\n    menu 1\n  picture 2" (text): the masks, one a line: "row", "column" or "grid 3" holds what stands further in below it; a mask is a name and a size: a part (2), 40%, 300px, or "hug", as large as the Text in it, and perhaps "min 80" or "max 400" in pixels. "at 60% right bottom" makes it smaller than its place. "detail logo 120px 60px in picture right bottom" lies over the others, in a corner. The same name again repeats that mask. # starts a note
- gap = 2 (0 to 20) [takes no wire]: the space between two masks, in % of the shorter side of the canvas
- pad = 3 (0 to 40) [takes no wire]: the space around all masks, in % of the shorter side of the canvas
- inset = 3 (0 to 40) [takes no wire]: how far a detail stays from its corner, in % of the shorter side of the canvas. One that you drag somewhere else keeps its own distance, in pixels
- block = "" (text): which mask the outputs are about: also the button Output of a mask on the canvas. "all masks": the mask and the points are of every one, and x, y, width and height of the first
- tall = "" (text): the arrangement for a tall screen: only what is different. "menu 0.6" gives a mask another size. "column" alone turns the whole. "column" with masks in it is a new division; a mask without a size keeps its own, and one you do not name comes last. Empty: one arrangement for every screen
- tablet = "" (text): a third arrangement, for a tablet: between the first one and the tall one, in the same words as "tall" (only what is different from the first). A screen that is not tall but less wide than "tablet ratio" has it; the masks go by way of it from wide to tall. Empty: no tablet arrangement
- choose = "by shape" (one of by shape | by slider): "by shape": the tall arrangement comes by itself on a tall screen. "by slider": the slider "arrange" says it, so a click, keys or a Director can
- ratio = 1 (0.2 to 4) [takes no wire] [only when choose is by shape]: the width of the screen divided by its height: below this the tall arrangement counts. 1 is a square
- narrow = 0 (0 to 4000) [takes no wire] [only when choose is by shape]: a screen of fewer pixels wide than this has the tall arrangement as well, whatever its shape. 0 is off
- tabletratio = 1.6 (0.2 to 4) [takes no wire] [only when choose is by shape]: with a tablet arrangement: a screen that is not tall, but whose width divided by its height is below this, has the tablet one. 1.33 is 4:3, 1.78 is 16:9
- tabletnarrow = 0 (0 to 4000) [takes no wire] [only when choose is by shape]: with a tablet arrangement: a screen of fewer pixels wide than this has it as well, when it is not tall. 0 is off
- arrange = 0 (0 to 1) [only when choose is by slider]: 0 is the first arrangement, 1 the tall one, and between them the masks are on their way; with a tablet arrangement that one is 0.5. A wire switches it in the middle: a Toggle, or the "state" of a Director
- glide = 0.6 (0 to 10) [takes no wire]: the seconds the masks take from one arrangement to the other. Keys on "arrange" set their own pace
- flow = 0 (-10000 to 10000): how many masks have gone by: the ones that repeat go round, one out while the next comes in, and it comes back as another one (Vary gives it other values). A grid goes by its rows. For keys, a wire or a Drive
- speed = 0 (-10 to 10) [takes no wire]: the same by itself: how many go by in a second. Below 0 the other way
- push = 0 (0 to 20): the masks at the point below grow, and the others make room: how much larger they get
- pushx = 50 (-100 to 200): where it pushes, in % of the width. The "x" of a Pointer follows the mouse
- pushy = 50 (-100 to 200): where it pushes, in % of the height
- reach = 30 (1 to 300): how far the push reaches, in % of the shorter side of the canvas
- uneven = 0 (0 to 1): how different the masks are in size, by chance. One that comes in while they flow has a size of its own
- swell = 0 (0 to 1): waves that go over the masks by themselves: they grow and give way in turn
- pace = 0.1 (0 to 2) [takes no wire]: how fast those waves go, in rounds a second
- seed = 1 (0 to 99) [takes no wire]: another seed, other sizes for "uneven"

## Used in (5, the recipes and the smallest first)
- example "Cards: one designed card, and every copy has its own title, number, colours and drawing"
- example "Posters: a photo and a title of its own on every poster, and new ones keep coming in"
- example "A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them"
- example "Blend Space: one word between five styles, with a block that is a joystick"
- example "Living space: planes that make room for each other and for the mouse"
