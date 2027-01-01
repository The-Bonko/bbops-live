# menu: Menu
Shelf: Input

A menu: a list of choices, some with choices folded in under them. It is on the page by itself, as a bar or a column, with real links, so Tab, Enter, Escape and a screen reader work. Every choice says where it goes: to a scene (wire "scene" into the "pick" of a Scenes), to an address, or nowhere, and then only its number changes. For a menu of your own look every choice is a point as well, with the numbers "hover", "open" (1 when it is folded out) and "on" (1 when it is chosen), which glide: a Point Style, an Adjust or a Render Points behind it does what you like with them. Points in "places" say where the choices stand, such as a circle of a Point Pattern: with as many points as choices each has its own, with fewer they are for the heads. In a Director "scene" is the state a choice goes to: a cue is "any > smoke when a = 1".

## In
- places (points): where the choices stand: a Point Pattern, a Layout, a Table or a Curves to Points. Without it the menu is a bar or a column
- no slider takes a wire

## Out
- out (points)
- mask (mono) "mask"
- chosen (value)
- scene (value)
- opened (value)
- switches (value)
- click (value) "event"

## Sliders (name = start value, range)
- items = "Home\nWork\n  Smoke\n  Water\n  Light\nAbout" (text): one choice a line; what stands further in is folded in under the line above it. Behind " > " stands where it goes: "Smoke > scene 1", "Shop > https://…", or nothing
- start = 0 (-1 to 31) [takes no wire]: the choice that is chosen at the start: the first is 0, and those that are folded in count too. -1 is none
- after = "close" (one of close | stay open): what a folded out list does when something in it is chosen
- direction = "row" (one of row | column): the heads beside each other, or below each other. Not used with points in "places"
- font = "system-ui, sans-serif" (text): a font family as in CSS, for example Georgia, serif
- file = "" (text): a font of your own: choose a file and it travels inside the project, or give its address. Only use a font you may put on the web
- size = 2.6 (1 to 40) [takes no wire]: height of the letters, in % of the canvas height
- weight = 600 (100 to 900) [takes no wire]: 100 is thin, 400 normal, 900 black (when the font has it)
- stretch = "normal" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): how wide the letters are, from 50% to 200% (when the font has it)
- tracking = 0 (-0.1 to 1) [takes no wire]: space between the letters, in em
- x = 50 (0 to 100) [takes no wire]: in % of the canvas width
- y = 7 (0 to 100) [takes no wire]: in % of the canvas height
- align = "center" (one of left | center | right): which side of the menu stands at x
- width = 92 (5 to 100) [takes no wire]: the widest a bar gets, in % of the canvas width: what does not fit goes to a second line
- gap = 2 (0 to 30) [takes no wire]: the space between two heads, in % of the shorter side of the canvas
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000) [takes no wire]: the smallest its letters get, in pixels, whatever the mask
- max = 0 (0 to 4000) [takes no wire]: the largest its letters get, in pixels, whatever the mask. 0 is no limit
- colour = [0.9,0.91,0.925] (a list of 3): of the words
- accent = [0.867,1,0.459] (a list of 3): of the choice that is chosen, and halfway there under the pointer
- ground = [0.098,0.11,0.129] (a list of 3): the colour behind what is folded out
- solid = 0.92 (0 to 1) [takes no wire]: how much of that ground there is: at 0 only the words are left
- line = [0.169,0.184,0.216] (a list of 3): the colour of the line around that ground
- thick = 0 (0 to 20) [takes no wire]: how thick that line is, in pixels. 0 is no line
- corners = 7 (0 to 60) [takes no wire]: how round the corners of that ground are, in pixels
- glide = 0.25 (0 to 5) [takes no wire]: the seconds "hover", "open" and "on" take to get there, on the page and as numbers
- show = 1 (0 to 1) [takes no wire]: how visible the words themselves are. At 0 your own drawing is left, and the links still work
- look = "words" (one of words | buttons): "buttons": every choice is a round button, filled with "chosen colour" while it is chosen or a switch of it is on (the words keep their own colour, so they stay readable on any colour). A choice with an icon then shows only its icon; its name and sentence come up beside it under the pointer
- narrow = "off" (one of off | one button): "one button": on a canvas narrower than "below" only the chosen head is left, and every tap goes on to the next one, with its name and sentence beside it for a moment. A phone, or a kiosk screen that stands upright
- below = 600 (0 to 4000) [takes no wire]: for "narrow": the width of the canvas, in pixels, below which the menu is one button

## Used in (4, the recipes and the smallest first)
- example "Style: a whole page goes from day to night"
- example "Loose words: they rest, wake when touched, can be thrown and fall into order"
- example "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row"
- example "Menu: a bar that goes to three scenes"
