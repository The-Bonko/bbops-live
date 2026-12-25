# letterwalk: Letter Walk
Shelf: Recipes

Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching. Wire "points" of one Text into "points" and those of the Text that says where they go into "target", and put a Render Type behind it. With "letters" they also become the other text on their way. Inside are a Grid Route (the ways), a Follow Curve (the going) and a Point Blend (the looks); for another order a Point Sort and a Point Match as well. How far a letter is comes along as a number, "walk", for a Letter Swap or a Point Style behind it.

## In
- points (points): the letters that walk: the points of a Text
- target (points): where they go: the points of another Text
- walls (curves): cells nobody may enter: the "curves" of a Shape, an SVG In
- time (value): the seconds it counts on: the clock when nothing is wired in, or the seconds since a click
- every slider with a number, as "p:<name>", but apart, patience, cell

## Out
- out (points)

## Sliders (name = start value, range)
- speed = 6 (0.1 to 60): how many cells a letter walks in a second
- order = "forward" (one of forward | backward | centre | edges | random): who leaves first: the first letter, the last, the middle one, the two ends, or by chance
- apart = 1 (0 to 20) [takes no wire]: how many steps there are between one letter that leaves and the next (0: all at once, as far as there is room)
- patience = 0.5 (0 to 1) [takes no wire]: what a letter does when another is in its way: 0 walks around, 1 waits
- cell = 100 (10 to 400) [takes no wire]: the size of a cell: 100 is as wide as the widest letter and as high as the font. Below that letters can touch
- letters = "keep" (one of keep | become the other text): what they say when they arrive: still the first text, or the other one. A longer text gets letters on the way, a shorter one loses some. They are drawn in the font of the first Text
- by = "clock" (one of clock | amount): what moves it on: the clock (or a wire in "time"), or the slider "amount"
- amount = 0 (0 to 1): how far the whole walk is: 0 is the first text, 1 the second
- start = 0.5 (-600 to 600): how many seconds it waits before it starts
- then = "stay" (one of stay | back | again | back and again): what happens at the end: they stay, walk back, start again, or walk back and start again
- rest = 1 (0 to 600): how many seconds they rest before they go back or start again

## Presets
- Another sentence: {"letters":"become the other text","then":"back and again"}
- March: {"apart":0,"patience":1,"speed":4}
- Snake: {"apart":1,"patience":1,"speed":10}
- Shuffle: {"order":"random","apart":0.5,"patience":0}
