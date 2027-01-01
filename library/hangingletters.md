# hangingletters: Hanging Letters
Shelf: Recipes

Hangs every letter of a Text on a cord. At rest they stand where the Text has them; the wind makes them swing, and what you wire into "push" does too. Other points work as well: "points" gives where they hang now, for a Render Points or lamps of your own. Inside are a Strands (the cords), a Points block with a Hold Together, and a Point Blend that brings the letters to the ends: press I to see them, and "Make editable" to change more.

## In
- points (points): what hangs: the points of a Text
- push (vector): a direction (x, y) per place that pushes them, in pixels per second, such as the "flow" of a Pointer; "comb" says how hard
- every slider with a number, as "p:<name>"

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- length = 300 (1 to 4000): how long the cords are, in pixels
- wind = 0.5 (0 to 10): how hard the wind blows
- comb = 0.4 (0 to 10): how hard the mouse pushes them: what comes in at "push". 0 does nothing
- calm = 1 (0 to 20): how soon they come to rest: 0 swing on for a long time
- gravity = 1 (0.05 to 10): how heavy they are: heavy letters swing fast and stay straighter
- thick = 1 (0 to 20): how thick the cords are, in pixels; 0 hides them

## Presets
- Still air: {"wind":0.1,"calm":1.5}
- Breeze: {"wind":0.5,"calm":1}
- Storm: {"wind":2,"calm":0.4}
- Balloons: {"length":420,"gravity":0.3,"wind":0.3,"calm":3}

## Used in (2, the recipes and the smallest first)
- recipe "Letters on cords"
- example "Letters on cords, heavy and swinging"
