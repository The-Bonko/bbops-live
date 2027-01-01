# text: Text
Shelf: Generate
Write "version": 2 beside its "type"

Real text on the canvas: drawn by the browser, so sharp at every size. "out" is the shape of its letters, to build effects on; "ink" is the same letters in the colour of the text, clear around them. The real letters lie on top of the picture as long as their shape reaches it in place. When every way to the picture goes through a node that moves or smears it (a Blur, a Warp, a Trail), the letters are left to the picture, so the effect is what you see. "letters" overrules that. A graph can hold twelve Text nodes whose letters are drawn, and more that only give points. "points" gives one point in the middle of every letter (or word, or line: see "per"), in reading order, with half the font size as its size and the colour of the text. Every node for points works on them. Beside each point stand "word" and "line" (which one it is in, the first is 0), "place" (0 for the first letter of its line, 1 for the last, counted in letters) and "advance" (its width in pixels): a Point Style or an Adjust node reads them by name. In a block, set "number" of the Points Begin to "as source". A part in a colour of its own: [#ddff75]●[/] (a hex colour, closed by [/]), as the dot behind a name; the words stay the same, only that part has the other colour (on the real letters on the page). A text can have holes: with a number wired into "a", {a} is that number, {a:0.0} has one digit behind the point, {a:mm:ss} is a time and {a: home | smoke | water} picks a word by it. {name} is what the page gives under that name, {name=guest} says guest until then. With the points of a Table (or others that are known before the picture is made) in "data", the text is written once for every one of them, on its place, and the words between { } are filled in: {label}, {value}, or any column by its name. {value:1} has one digit behind the point. When something reads "points", those texts are the lines of this Text instead, one for each row: with "per" on line a Render Type puts them wherever you like.

## In
- data (points): writes the text once for each of these points, with what they hold filled in: those of a Table, a Layout, a Point Pattern or a Curves to Points
- a (value): a number the text writes where it says {a}
- b (value): a number the text writes where it says {b}
- c (value): a number the text writes where it says {c}
- d (value): a number the text writes where it says {d}
- the sliders row, as "p:<name>"

## Out
- out (mono) "mask"
- ink (color)
- points (points)

## Sliders (name = start value, range)
- text = "Type" (text): the words; a new line starts a new line
- field = "" (text): a name makes this a field that visitors can type in, such as name. What they type then stands here, and a Text with {name} says it too, everywhere; a Page In with that name knows when, and how long it is. Until somebody types it shows its own text. Enter is done, Shift+Enter a new line. In the studio switch on Play (M) first
- font = "system-ui, sans-serif" (text): a font family as in CSS, for example Georgia, serif
- file = "" (text): a font of your own: choose a file (WOFF2, WOFF, TTF or OTF) and it travels inside the project, or give its address. "font" is used for what it does not have. Only use a font you may put on the web
- fit = "off" (one of off | width | box): lets the text find its own size, on every screen: "width" makes the longest line as wide as "width" says, "box" makes the text as large as fits in "width" by "height". "off" uses "size"
- size = 18 (1 to 80) [takes no wire]: height of the letters, in % of the canvas height
- weight = 700 (100 to 900) [takes no wire]: 100 is thin, 400 normal, 900 black (when the font has it)
- stretch = "normal" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): how wide the letters are, from 50% to 200% (when the font has it)
- tracking = 0 (-0.1 to 1) [takes no wire]: space between the letters, in em
- leading = 1.05 (0.6 to 2.5) [takes no wire]: height of a line
- align = "center" (one of left | center | right): how the lines stand against each other
- per = "letter" (one of letter | word | line): for "points": one point for every letter, word or line. Spaces get none. Scripts with joined letters, such as Arabic, always go per word
- x = 50 (0 to 100) [takes no wire]: in % of the canvas width
- y = 50 (0 to 100) [takes no wire]: in % of the canvas height
- width = 90 (5 to 100) [takes no wire]: the widest a line gets, in % of the canvas width
- height = 80 (5 to 100) [takes no wire]: for "box": how high the text may get, in % of the canvas height
- in = "" (text): the mask of a Layout node it stands in. Every place and size of this node is then a part of that mask instead of the canvas. "canvas" is no mask
- pin = "off" (one of off | left top | top | right top | left | middle | right | left bottom | bottom | right bottom): to which side or corner of its mask it holds, whatever its size. x and y move it from there, counted from 50. "off": x and y alone say where its middle is
- min = 0 (0 to 4000) [takes no wire]: the smallest its letters get, in pixels, whatever the mask
- max = 0 (0 to 4000) [takes no wire]: the largest its letters get, in pixels, whatever the mask. 0 is no limit
- shiftX = 0 (-20 to 20) [takes no wire]: how far each text stands to the right of its point, in times the size of its letters
- shiftY = 0 (-20 to 20) [takes no wire]: how far each text stands below its point, in times the size of its letters. Below 0 is above it
- side = "on the point" (one of on the point | above its box | below its box | in its corner): for points with a size, such as those of a Blob Tracker or a Layout: where the text stands against the box. The last three begin at its left edge
- rows = "all" (one of all | one): all: the text once for every point, at its place. one: only for the row that "row" says, at the place of this Text itself
- row = 0 (0 to 4095): which row: 0 is the first, and after the last one it starts again. Wire a Counter in for the next one at every click
- lay = "as lines" (one of as lines | on their points): for "points" of a Text with data. as lines: the texts are the lines of one text, for a Render Type that puts them on other points. on their points: every letter stands where you see it in its label, so the letters can fly off by themselves
- update = 10 (0 to 60) [takes no wire]: how many times a second numbers that change are written again: faster than about 10 nobody can read them. 0 is every step. Their places always follow every step
- card = "off" (one of off | on): on: every row is a card of its own, with a picture, its text and a link, instead of a line. Its points are then one for every card, so a Render Type carries whole cards over a swarm. The first line of the text is the title
- picture = "" (text): the column that holds the address of the picture of a card, such as pic. Empty: no picture
- link = "" (text): the column that holds where a card goes when it is clicked: an address of this site, or http(s). Empty: no link
- band = "" (text): the column of colours (such as #85C4A8) for the band at the top of a card. Empty: no band
- fill = [1,1,1] (a list of 3): the colour of a card
- cardwidth = 8 (1 to 40) [takes no wire]: how wide a card is, in times the size of its letters
- tier = "" (text): the column that says how much each card shows: "big" is a card that is wider (see "big width"), "label" is only its first line, with the band as a dot in front of it; any other word, or none, is an ordinary card. Empty: every card the same. Featured work beside the rest, or the many small things of a register beside the few that matter
- bigwidth = 2 (1 to 6) [takes no wire]: for "tier": how many times as wide as the others a big card is
- edge = [0.03,0.035,0.045] (a list of 3): the colour of the thin line around a card ("edge width") and of its shadow
- edgewidth = 0 (0 to 8) [takes no wire]: how thick the line around a card is, in pixels. 0: no line. 1 with "edge opacity" at 0.25 is a quiet line that holds a light card apart from a light page
- edgeopacity = 0.25 (0 to 1) [takes no wire]: how much of "edge" the line around a card shows: low lets the page through, so it stays a hairline
- shadow = 0 (0 to 1) [takes no wire]: a shadow under every card, in the colour of "edge": 0 none; low is a hard line just below the card, as a sheet of paper on a table; higher lifts the card off the page, softer and further
- cardhtml = "" (text): the HTML of one card, written by you, instead of the card that is built in: <article class="card"><img src="{pic}"><h3>{name}</h3><p>{sentence}</p></article>. {column} writes what the row holds in that column, as text, also in href, src, alt, class and style. One element at the top. No script runs: the same rules as the HTML node. Empty: the card that is built in
- cardcss = "" (text): the CSS of "card html". It holds only inside these cards. {column} is what the row holds there (border-color: {band}). A Render Type that carries the cards gives each one data-level ("card", "name" or "dot", by its size on the screen, see "detail") and the numbers of its point as variables (var(--focus), see "numbers" there), so .card[data-level="name"] p { display: none } and opacity: calc(0.4 + 0.6 * var(--focus)) work. Transitions are kept, so a card can come up softly. 1em is the size of the Text
- foot = "" (text): a second text for every point of a Table, where it stands on the axis, such as {label}. It shifts the other way
- colour = [1,1,1] (a list of 3): of the text itself
- show = 1 (0 to 1) [takes no wire]: how visible the text itself is; at 0 only its shape is left for the graph
- letters = "auto" (one of auto | always | never): the real letters on top: "auto" hides them when an effect changes their shape

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"font":"Anybody, system-ui, sans-serif","colour":[0.0314,0.0353,0.0431]}

## Used in (111, the recipes and the smallest first)
- recipe "Words that breathe and lean"
- recipe "Foil balloon letters"
- recipe "A countdown"
- recipe "A number in a text"
- recipe "Letters that drift apart"
- recipe "Colour that spreads from shapes"
- recipe "Text that wobbles"
- recipe "Lines on their time"
- recipe "Outlines"
- recipe "Letters on cords"
- recipe "Letters one after another"
- recipe "Bevel"
- and 99 more
