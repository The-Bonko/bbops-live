# blend: Blend
Shelf: Combine

Lays b on top of a. "over" covers, "add" adds light, "multiply" darkens, "screen" brightens, "max" keeps the brightest, "pigment" mixes them as paint: blue and yellow give green, at amount 1 in equal parts. "mask" says where b counts, the amount how much.

## In
- a (any): below
- b (any): on top
- mask (mono): where b counts
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "over" (one of over | add | multiply | screen | max | subtract | pigment): how b comes on top of a
- amount = 1 (0 to 1): how much of b

## Used in
- recipe "Words around a blob"
- recipe "Fireflies"
- recipe "A thousand sparks light a wall"
- recipe "Sparks that light a word"
- recipe "Sparks in smoke"
- recipe "Tiles that turn over"
- recipe "Gears that turn"
- example "Routes: the shortest ways over the hills"
- example "Menu: a bar that goes to three scenes"
- example "Style: a whole page goes from day to night"
- example "Masks: worn paint and dust on a gear"
- example "Volumes: a glowing ball inside a dark cloud"
