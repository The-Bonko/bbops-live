# rendertype: Render Type
Shelf: Points

Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point. So whatever moves the points moves the letters. Wire "points" of a Text in, with any nodes for points in between. Other points (a Point Pattern, for example) can carry the letters of a Text too: wire those into "points" and the points of the Text into "type". The letters lie on top of the picture as real, sharp text as long as they reach it in place, and are left to the picture behind a node that moves or smears it, or when there are very many (more than 1000, or 300 on a phone). With "vary" every letter has a weight or a width of its own, from a number of its point, when the font has them (a variable font). A point with a number called "bend" bends its letter (Text on Curve writes it): 0 is straight, 0.5 is round a circle with a radius of one letter height, below 0 the other way. A point with a number called "fill" (a Point Style with "colourway: fill") fills its letter from below with its colour, as far as the number says (0 to 1), and the rest of the letter is "above".

## In
- points (points): the points that carry the letters
- type (points): optional: the points of the Text whose letters to use. The first point gets the first letter, and they start again when there are more points than letters
- move (vector) "direction": optional: pulls the letters themselves out of shape, how far in pixels at every place: "move" of an Elastic, or the "flow" of a Noise. They stay sharp, and it costs far less than pulling at their picture
- camera (camera): optional: a Camera to look through. Every letter then stands where the Camera sees its point in space, larger when it is near and smaller far away, and the letters stay real text. Without one the letters lie in the canvas, as they always did
- the sliders scale, band, squash, gap, room, rankpick, as "p:<name>"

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
- squash = 0 (0 to 3): squash and stretch: a letter that flies gets longer along the way it goes and thinner across, as a ball in a cartoon does, and stands as it was when it stops. 0 is none, 1 makes a letter that flies 40 letter heights a second (or faster) twice as long. It goes by the speed of its point: a Point Delay with "speed: of the spring", or a simulation. The letters are then drawn in the picture
- grid = "picture" (one of picture | fine): how fine the letters are drawn: "picture" goes with the pixels you see, "fine" is twice as sharp (four times the memory), for a node behind it that makes them larger or pulls them out, such as an Elastic, a Warp or a Transform
- pick = "" (text): the name of a number of the point that says which letter it shows, or which word or line (see "per" of the Text): 0 is the first, below 0 none. So a simulation can hand out texts. Empty: in their order
- stand = "on it" (one of on it | right of it | left of it | above it | below it | on its corner | inside it): where the letters stand at their point: in the middle of it, or beside it. A point with a "width" and a "height" (a block of a Layout) counts as that box, another one as a dot of its size. "inside it" makes them as large as fits in the box
- gap = 0.2 (-2 to 10) [only when stand is right of it or left of it or above it or below it or on its corner or inside it]: the room between the letters and what they stand at, in times the height of the letters
- vary = "off" (one of off | weight | width | both): gives every letter a weight, a width or both of its own, for a font that has them. The letters are then always drawn in the picture
- name = "t" (text): the name of the number of the point that says where it is: 0 is the first of the two ends below, 1 the second. A Stagger writes "t"
- weight0 = 100 (1 to 1000) [takes no wire] [only when vary is weight or both]: the weight of a letter at 0 (100 is thin, 400 normal, 900 black)
- weight1 = 900 (1 to 1000) [takes no wire] [only when vary is weight or both]: the weight of a letter at 1
- width0 = "normal" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): the width of a letter at 0
- width1 = "extra expanded" (one of ultra condensed | extra condensed | condensed | semi condensed | normal | semi expanded | expanded | extra expanded | ultra expanded): the width of a letter at 1
- room = 1 (0 to 2) [only when vary is weight or width or both]: how much the other letters of the line make room for a letter that gets wider: at 0 they stay where they are
- line = "grows" (one of grows | keeps its length): a line whose letters get wider or narrower: it grows and shrinks with them (as far as "room" says), or it keeps its length, so a wide letter squeezes the others, as in a poster where every line is as wide as the page. It counts the letters, not the spaces between words
- lies = "upright" (one of upright | in its plane): how a letter stands at its point: "upright" faces you, turned only by the turn of the point; "in its plane" lies in the plane of the point, across the normal it carries (a Point Pattern on "cylinder" or "sphere"; a Transform turns it along): seen from the side it is narrower, from behind it is mirrored. With a Camera wired in, as the Camera sees it. The letters stay real text
- detail = "all" (one of all | by size): for the cards of a Text: "by size" shows less of a card the smaller it is on the screen, as a map does when you zoom out. Below "label below" only its name is left, below "dot below" a dot in the colour of its band. A register of hundreds of things stays calm from afar and is all there when you come near
- labelbelow = 110 (0 to 2000) [takes no wire]: how wide a card has to be on the screen, in pixels, to show its picture and its sentence; narrower, it is only its name
- dotbelow = 40 (0 to 2000) [takes no wire]: how wide a card has to be on the screen, in pixels, to show its name; narrower, it is a dot
- namesize = 11 (2 to 40) [takes no wire]: the smallest a name is drawn, in CSS pixels: smaller cards keep their names this large. Lower lets more names fit beside each other on a small screen, as a map of a whole city has small names
- names = "on a card" (one of on a card | plain): how a name looks: "on a card" keeps the fill, edge and shadow of its card; "plain" is only the words, with a soft edge in the fill colour so they stay readable over lines, as the names on a map. Plain names that lie over each other stay readable longer
- budget = 0 (0 to 1000) [takes no wire]: the most whole cards on the screen at once; 0 is no limit. Of the cards that are large enough to be whole, only this many with the highest "rank" are, and the others stay a name. A world of hundreds of things then costs the page no more than one of forty, and what you zoom in on gets its cards, since only cards on the screen count
- budgetnarrow = 0 (0 to 1000) [takes no wire]: the budget on a screen narrower than 640 pixels, such as a phone; 0 takes "budget"
- clear = "off" (one of off | on): for many cards close together: "on" lets no card or name lie over one that counts more ("rank"). The one that counts less steps down, a card to its name and a name to a dot, as the names on a map: from afar the most important are readable, and coming near brings up the rest
- dots = "elements" (one of elements | drawn): for hundreds of cards: "drawn" draws the cards that are a dot on one canvas of the page, in the colour their dot has, instead of keeping an element of the page for each. A phone moves thirty cards easily and four hundred not. A dot that is drawn cannot be clicked or reached with Tab until it is a name or a card again
- cardleast = 0 (0 to 600) [takes no wire]: with a budget or "clear": the cards that count most are drawn at least this wide, in pixels of the screen, also where their points are small, so an overview shows its most important things as cards. A row whose rank is 0 stays the size of its point. 0 leaves every card the size of its point
- rank = "" (text): for a budget: the column of the rows of the Text that says how much a card counts (higher goes first), such as: weight. Without one the first rows go first. With "which rank: by a wire" several columns, with a comma between them: weight, core, wired
- whichrank = "the first" (one of the first | by a wire): which column of "rank" counts: the first, or the one "rank pick" says, so a Menu changes who gets a card: the most used in one order, the middle of every family in another
- rankpick = 0 (0 to 7) [only when whichrank is by a wire]: which column of "rank" counts, counted from 0; between two whole numbers a card counts for a part of each, so a change glides
- numbers = "" (text): for cards with a "card html" of their own: the numbers of a point that its card gets as CSS variables, their names with a space between them (at most four), such as: focus heat. var(--focus) in the "card css" is then the number the point carries now, written in steps of 1/32. A Link Focus, a Point Value or a Falloff in front lights up, dims or opens a card without a kernel knowing about cards
- steady = "off" (one of off | on): for letters and cards on the page: "on" lets each one go half the way to its point at every picture, so it moves evenly where a slow screen shows one step of the simulation in one picture and two in the next (a phone at 45 frames a second). It is a picture behind, and comes to rest exactly where its point is
- breathe = 0 (0 to 60) [takes no wire]: for letters and cards on the page: how far each one sways on its own, slowly, in pixels: a register that lives while it stands still. Only drawn: the points stay where they are
- lean = 0 (0 to 40) [takes no wire]: how far a card leans towards the pointer when it comes near (within 220 pixels), in pixels
- give = 0 (0 to 0.4) [takes no wire]: how much a card that moves fast gives along its way, and gets its shape back as it slows: 0.08 is 8% longer at speed
- lift = 0 (0 to 0.5) [takes no wire]: how much larger a card grows while the pointer is on it: 0.06 is 6%
- enter = 0 (0 to 3) [takes no wire]: how long a card takes to come in when it first shows, in seconds: it grows from nothing, a little past its size and back (0: it is simply there). Only drawn
- enterstep = 0.012 (0 to 0.2) [takes no wire]: the seconds between one card coming in and the next, in the order of the points: the first point first. Cards that show later come in on their own
- overshoot = 0.15 (0 to 0.6) [takes no wire]: how far past its size a card grows as it comes in, before it settles: 0.15 is 15%
- frost = 0 (0 to 40) [takes no wire]: for cards with "numbers": while the first of those numbers is at "frost above" or more on some cards (a Link Focus under the pointer), those cards come to the front and everything else on the page goes under one frosted layer, blurred by this many pixels (0: no frost)
- frostabove = 0.5 (0 to 1) [takes no wire]: from which value of the first of the "numbers" a card comes in front of the frost
- frostcolour = "" (text): the colour over the frost, as CSS (#ece2eb); empty: the first background behind the cards that is not see-through, else white
- frostlight = 0.55 (0 to 1) [takes no wire]: how much of the colour of the page lies over the frost: 0 only blurs, 1 hides what is behind
- frostropes = "as they are" (one of as they are | ink): the ropes of a Render Lines between two cards in front of the frost: "as they are", twice as wide; "ink": dark dashes that run along a soft line, so the links of the focus read at once
- frostink = [0.03,0.035,0.045] (a list of 3) [only when frostropes is ink]: the colour of the ropes of the focus
- hovername = "" (text): the name of a Page In that hears which card the pointer rests on: its row, counted from 1 (0 when it is on none). Into the "pick" of a Link Focus, the focus is the card under the pointer as it is drawn, also where many points lie under one card. It picks after the pointer has stayed on a card a moment, and lets go a little later

## Used in (38, the recipes and the smallest first)
- recipe "Words that breathe and lean"
- recipe "Letters that drift apart"
- recipe "Letters one after another"
- recipe "Lines from behind their edge"
- recipe "Words that glitch apart"
- recipe "Letters pushed by the mouse"
- recipe "A wall of words that sways"
- recipe "Delay per letter on the mouse"
- recipe "Ripple from the click"
- recipe "Every third line the other way"
- recipe "Letters that grow near the mouse"
- recipe "Spin, then grow"
- and 26 more
