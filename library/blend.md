# blend: Blend
Shelf: Combine

Lays b on top of a. "over" covers, "add" adds light, "multiply" darkens, "screen" brightens, "max" keeps the brightest, "pigment" mixes them as paint: blue and yellow give green, at amount 1 in equal parts. "min" keeps the darkest of the two, as ink that does not cover ink: feed a Blend in min back through a Feedback and a moving mark leaves a trail. "mask" says where b counts, the amount how much. "mix" goes from a to b in proportion (Mix): at amount 0.5 half of each, coverage and all; "mask" then says how far, per place, in the place of the amount.

## In
- a (any): below
- b (any): on top
- mask (mono): where b counts; for "mix": how far from a to b, per place
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "over" (one of over | add | multiply | screen | max | subtract | pigment | min | mix): how b comes on top of a; "mix" fades from a to b by the amount, or per place by what is wired into "mask" (the Mix of before)
- amount = 1 (0 to 1): how much of b

## Used in
- recipe "Words around a blob"
- recipe "Fireflies"
- recipe "A thousand sparks light a wall"
- recipe "Sparks that light a word"
- recipe "Sparks in smoke"
- recipe "An ink trail"
- recipe "Tiles that turn over"
- recipe "Letters that bounce off a shape"
- recipe "Gears that turn"
- example "Routes: the shortest ways over the hills"
- example "Menu: a bar that goes to three scenes"
- example "Style: a whole page goes from day to night"
