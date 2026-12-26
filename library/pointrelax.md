# pointrelax: Point Relax
Shelf: Points

Keeps points apart: every point moves away from the points that are closer to it than "distance". On its own it spreads a heap of points out evenly, in a few rounds. Between Points Begin and Points End the points bump into each other, as balls: with a Point Force that pulls them down and a Point Collide as the floor they lie in a heap. Put it behind the forces, and set "substeps" on the Points End to 4 or more for a heap that does not sink in. With "apart" on "size" every point keeps its own size free, so large and small points pack together.

## In
- points (points): the points that keep their distance
- distance (mono): a shape they stay out of, or inside of: the "distance" of a Shape or of a Mono to SDF behind a Text, in pixels, negative inside. They are kept there in every round, so a heap can lean on it
- volume (volume): a shape in space they stay out of: a Shape 3D, an Extrude
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- apart = "distance" (one of distance | size): "distance": every two points stay "distance" apart. "size": every point keeps its own size free, as a ball of that radius; "distance" is then the largest ball it counts
- distance = 24 (1 to 1000): how far apart two points stay, in pixels. With "apart" on "size": the width of the largest ball
- unit = "pixels" (one of pixels | %): what "distance" and "margin" counts in: pixels, or % of the shorter side of the canvas (the height of a wide one, the width of a phone in portrait), so it looks the same on every canvas (1 is about 11 pixels on a canvas of 1920 by 1080)
- strength = 1 (0 to 1): how much of an overlap is undone in a round: 1 is hard balls, less is soft
- bounce = 0.3 (0 to 1): between Points Begin and Points End: how much of the speed away from each other they keep: 0 is balls of clay, 1 is rubber, and makes a heap restless
- keep = "outside" (one of outside | inside): for "distance": "outside" makes the shape something they lie on or around, "inside" makes it a box or a letter they fill
- margin = 0 (-50 to 200): for "distance" and "volume": how far they stay from the edge, on top of their own radius, in pixels
- rounds = "2" (one of 1 | 2 | 4 | 8): how many times it is worked out. More spreads further in one go and makes a heap firmer, and costs that many times as much
- pieces = "all" (one of all | apart): "apart": points with the same number "piece" do not push each other, only the points of other pieces. For a Hold Shape, whose pieces (boxes, letters) can then have points that overlap, so nothing slips in between
- balance = "auto" (one of auto | off | on): between Points Begin and Points End: "auto" is "on" when "pieces" is "apart", else "off". "on" gives every two balls that push each other away the same speed back, so a heap does not slowly wander off to one side. "off" is how it was
- roll = "off" (one of off | on): between Points Begin and Points End: "on" lets every point turn as it rolls over what it lies on, so a mark or a letter on it rolls along. In the air it keeps its turn
- within = "plane" (one of plane | space): "plane": points move apart over the canvas and keep their depth. "space": in depth as well

## Used in
- recipe "Cards you can grab and throw"
- recipe "It rests, and wakes when touched"
- example "Letters full of balls: they bump into each other"
- example "A photo that cracks and falls in a heap of shards"
- example "A word that falls apart into letters"
- example "Type fall: words that drop to the floor and can be thrown"
- example "Loose words: they rest, wake when touched, can be thrown and fall into order"
- example "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row"
