# rendertype: Render Type
Shelf: Points

Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point. So whatever moves the points moves the letters. Wire "points" of a Text in, with any nodes for points in between. Other points (a Point Pattern, for example) can carry the letters of a Text too: wire those into "points" and the points of the Text into "type". The letters lie on top of the picture as real, sharp text as long as they reach it in place, and are left to the picture behind a node that moves or smears it, or when there are very many (more than 1000, or 300 on a phone). With "vary" every letter has a weight or a width of its own, from a number of its point, when the font has them (a variable font). A point with a number called "bend" bends its letter (Text on Curve writes it): 0 is straight, 0.5 is round a circle with a radius of one letter height, below 0 the other way. A point with a number called "fill" (a Point Style with "colourway: fill") fills its letter from below with its colour, as far as the number says (0 to 1), and the rest of the letter is "above".

## In
- points (points): the points that carry the letters
- type (points): optional: the points of the Text whose letters to use. The first point gets the first letter, and they start again when there are more points than letters
- move (vector) "direction": optional: pulls the letters themselves out of shape, how far in pixels at every place: "move" of an Elastic, or the "flow" of a Noise. They stay sharp, and it costs far less than pulling at their picture
- every slider with a number, as "p:<name>"

## Out
- out (color)
- mask (mono)

## Sliders (name = start value, range)
- pivot = "centre" (one of centre | baseline): the place in a letter that it turns and grows around: its middle, or the middle of the line it stands on
- scale = 1 (0 to 10): makes every letter larger or smaller
- letters = "auto" (one of auto | always | never): the real letters on top: "auto" hides them when an effect changes their shape
- clip = "off" (one of off | line): "line" shows a letter only inside the line it came from (where its point is at home): move the points down with a Point Style and a Stagger, and the line slides up from behind its own edge. Not together with a "fill" on the points
- band = 2 (0.1 to 12) [only when clip is line]: how high the line is that a letter shows in, in times the size of its point: 2 is about the height of a line of text
- above = [0.086,0.086,0.1] (a list of 3): for letters whose point has a number "fill": the colour of the part above the fill
- grid = "picture" (one of picture | fine): how fine the letters are drawn: "picture" goes with the pixels you see, "fine" is twice as sharp (four times the memory), for a node behind it that makes them larger or pulls them out, such as an Elastic, a Warp or a Transform
- pick = "" (text): the name of a number of the point that says which letter it shows, or which word or line (see "per" of the Text): 0 is the first, below 0 none. So a simulation can hand out texts. Empty: in their order
- stand = "on it" (one of on it | right of it | left of it | above it | below it | on its corner | inside it): where the letters stand at their point: in the middle of it, or beside it. A point with a "width" and a "height" (a block of a Layout) counts as that box, another one as a dot of its size. "inside it" makes them as large as fits in the box
- gap = 0.2 (-2 to 10) [only when stand is right of it or left of it or above it or below it or on its corner or inside it]: the room between the letters and what they stand at, in times the height of the letters
- vary = "off" (one of off | weight | width | both): gives every letter a weight, a width or both of its own, for a font that has them. The letters are then always drawn in the picture
- name = "t" (text): the name of the number of the point that says where it is: 0 is the first of the two ends below, 1 the second. A Stagger writes "t"
- weight0 = 100 (1 to 1000) [only when vary is weight or both]: the weight of a letter at 0 (100 is thin, 400 normal, 900 black)
- weight1 = 900 (1 to 1000) [only when vary is weight or both]: the weight of a letter at 1
- width0 = "normal" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): the width of a letter at 0
- width1 = "extra expanded" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): the width of a letter at 1
- room = 1 (0 to 2) [only when vary is weight or width or both]: how much the other letters of the line make room for a letter that gets wider: at 0 they stay where they are
- line = "grows" (one of grows | keeps its length): a line whose letters get wider or narrower: it grows and shrinks with them (as far as "room" says), or it keeps its length, so a wide letter squeezes the others, as in a poster where every line is as wide as the page. It counts the letters, not the spaces between words

## Used in
- recipe "Letters that drift apart"
- recipe "Letters one after another"
- recipe "Delay per letter on the mouse"
- recipe "Spin, then grow"
- recipe "Ripple from the click"
- recipe "Every third line the other way"
- recipe "Words around a blob"
- recipe "Lines from behind their edge"
- recipe "Letters that melt together"
- recipe "Words that glitch apart"
- recipe "Words along a shape that you pull"
- recipe "Letters that break where you click"
