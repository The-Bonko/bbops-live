# blend: Blend
Shelf: Combine

Lays b on top of a. "over" covers, "add" adds light, "multiply" darkens, "screen" brightens, "max" keeps the brightest, "pigment" mixes them as paint: blue and yellow give green, at amount 1 in equal parts. "min" keeps the darkest of the two, as ink that does not cover ink: feed a Blend in min back through a Feedback and a moving mark leaves a trail. "mask" says where b counts, the amount how much. "mix" goes from a to b in proportion (Mix): at amount 0.5 half of each, coverage and all; "mask" then says how far, per place, in the place of the amount. "normals" lays the normal b over the normal a, as finer bumps on a larger relief (Normal Combine of Substance Designer, reoriented): two Height to Normals, or a normal of your own, with "amount" and "mask" for how much. "height" lays b on a where b stands higher, as stones that come up through sand (Height Blend of Substance Designer): a and b are heights, or pictures whose brightness is their height. "offset" lifts b, "contrast" makes the border hard. Of two heights the output is the height of both together; the output "which" is where b lies on top, for the "mask" of a second Blend that lays the colours of the two over each other the same way.

## In
- a (any): below
- b (any): on top
- mask (mono): where b counts; for "mix": how far from a to b, per place
- every slider with a number, as "p:<name>"

## Out
- out (as its input)
- which (mono) "mask"

## Sliders (name = start value, range)
- mode = "over" (one of over | add | multiply | screen | max | subtract | pigment | min | mix | height | normals): how b comes on top of a; "mix" fades from a to b by the amount, or per place by what is wired into "mask" (the Mix of before); "height" lays b where it stands higher than a (Height Blend)
- amount = 1 (0 to 1): how much of b
- offset = 0 (-1 to 1) [only when mode is height]: height: lifts b above a (above 0) or sinks it (below 0), so more or less of it comes through
- contrast = 0.9 (0 to 1) [only when mode is height]: height: how hard the border is where b comes through a. 0 is a soft fade over the whole range of heights, 1 a sharp edge

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (63, the recipes and the smallest first)
- recipe "Height blend"
- recipe "You, in front of the words"
- recipe "A text that visitors type"
- recipe "How much is painted"
- recipe "Text that glows"
- recipe "A poster you can pull off"
- recipe "Gears that turn"
- recipe "Datamosh"
- recipe "Ice that grows over a logo"
- recipe "Words around a blob"
- recipe "Fireflies"
- recipe "A thousand sparks light a wall"
- and 51 more
