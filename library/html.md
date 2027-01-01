# html: HTML
Shelf: Generate

A piece of HTML and CSS of your own, on the page as real HTML: sharp, selectable and read by a screen reader. For what Text, Menu and Layout have no parameter for. Numbers come in on "a" to "d": {a} in the text writes one ({a:0.0} with one digit, {a=17} says 17 until a wire gives one), var(--a) in the CSS is one, and var(--t) is the seconds and var(--u) 1% of the canvas height. Every block has the colours, fonts and sizes of the style of the project as variables (var(--live-accent), var(--live-body-font)), and the "css" of the style comes before its own CSS, so classes written there once work in every HTML node. An element with data-input="name" gives 1 under that name when it is clicked (or what its data-value says), and a field with data-input gives what is typed: a Page In with that name hears it, and a Text with {name} writes it. "out" is where its elements stand (the boxes of the elements at the top of the block, with their round corners), for effects around it. "look" is the block as a picture, for effects on it: a Warp, a Blur, Cards. While "look" is read the real HTML stays on the page but cannot be seen (see "page"), so what you see is the effect. When a work with a Page node is published, the headings, words and links of the block are written into the page itself, so a search engine reads them before anything runs. In "look" the fonts of the page (its @font-face rules) and Anybody show, beside those of the computer, and pictures as data: addresses. No script runs and nothing moves by itself: <script>, on… attributes, frames, addresses outside the project, CSS animations and transitions are taken out; moving comes in on the wires.

## In
- a (value): a number: {a} in the text, var(--a) in the CSS
- b (value): a number: {b} in the text, var(--b) in the CSS
- c (value): a number: {c} in the text, var(--c) in the CSS
- d (value): a number: {d} in the text, var(--d) in the CSS
- no slider takes a wire

## Out
- out (mono) "mask"
- look (color)

## Sliders (name = start value, range)
- html = "<div class=\"card\">\n  <h2>Open today</h2>\n  <p>until {a=17}:00</p>\n  <button data-input=\"more\">More</button>\n</div>" (text): the HTML of the block. {a} writes the number on "a"; data-input="name" on an element gives a click or what is typed under that name
- css = ".card {\n  padding: 1.2em 1.6em;\n  border-radius: 1em;\n  background: var(--live-ground, #15171a);\n  color: var(--live-ink, #f2f2ee);\n}\nh2 { margin: 0 0 0.2em; font-size: 2em; }\np { margin: 0 0 0.8em; }\nbutton {\n  font: inherit; border: 0; border-radius: 2em;\n  padding: 0.4em 1.2em;\n  background: var(--live-accent, #ddff75);\n  color: #111;\n}" (text): the CSS of the block. It holds only inside this block. var(--a) to var(--d) are the numbers on the wires, var(--t) the seconds, var(--live-…) the style of the project, var(--u) 1% of the canvas height. 1em is "size"
- size = 2.2 (0.5 to 20) [takes no wire]: how large 1em is, in % of the canvas height: everything in em grows with the canvas
- x = 50 (0 to 100) [takes no wire]: in % of the canvas width
- y = 50 (0 to 100) [takes no wire]: in % of the canvas height
- width = 40 (2 to 100) [takes no wire]: how wide the block is, in % of the canvas width; its height is what its HTML needs
- anchor = "middle" (one of middle | top left | top | bottom): which point of the block stands at x and y
- page = "auto" (one of auto | always | never): whether the real HTML can be seen. "auto": yes, unless "look" is read (then you see the effect on it). It always stays on the page for clicks and for a screen reader

## Used in (2, the recipes and the smallest first)
- example "HTML: an info panel of your own HTML and CSS, on a living ground"
- example "HTML: a poster of your own HTML that melts under the pointer"
