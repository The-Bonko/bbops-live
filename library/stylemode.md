# stylemode: Style Mode
Shelf: Utility

Takes everything that follows the style of the project to one of its modes, such as day or night: 0 is the style as it is, 1 is that mode, and in between it is on its way. Put keys on "amount", or wire a Menu, a Director, a Value or a Page In into it. It needs no wire to the picture, and works in the comps this one shows as well. Modes are made in the panel Style.

## In
- nothing
- every slider with a number, as "p:<name>", but glide

## Out
- out (value)

## Sliders (name = start value, range)
- mode = "" (text): the mode of the style it goes to
- amount = 1 (0 to 1): how far it is: 0 is the style as it is, 1 is the mode
- follow = "slider" (one of slider | dark device): "dark device" is 1 when the computer or phone of the visitor is set to dark, and 0 when not; "amount" is then not used
- glide = 0.7 (0 to 10) [takes no wire]: the seconds it takes to get there when a wire or the device says so. The slider and its keys set their own pace

## Used in (1, the recipes and the smallest first)
- example "Style: a whole page goes from day to night"
