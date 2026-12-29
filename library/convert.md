# convert: Convert
Shelf: Utility

Turns one type into another. To mono: the brightness of a picture, or x of a direction; "channel" picks one channel instead. To vector: (x, x) from a number, red and green from a picture. To color: white with that coverage from a number, (x, y, 0) from a direction. "shuffle" keeps the type and puts the four channels in another order, or sets one to 0 or 1 (a swizzle): blue from red and red from blue swaps them, x from y and y from x turns a vector a quarter.

## In
- source (any): what to turn into another type

## Out
- out (as its input)

## Sliders (name = start value, range)
- to = "mono" (one of mono | vector | color | shuffle): the type it turns into; "shuffle" keeps the type and puts the channels in another order
- channel = "auto" (one of auto | red | green | blue | alpha | length): to mono: this channel instead of the brightness (red and green are x and y of a direction)
- r = "r" (one of r | g | b | a | 0 | 1) [only when to is shuffle]: where the first channel (red, or x) comes from: a channel of the input, or 0 or 1
- g = "g" (one of r | g | b | a | 0 | 1) [only when to is shuffle]: where the second channel (green, or y) comes from
- b = "b" (one of r | g | b | a | 0 | 1) [only when to is shuffle]: where the third channel (blue, or z) comes from
- a = "a" (one of r | g | b | a | 0 | 1) [only when to is shuffle]: where the fourth channel (coverage, or w) comes from

## Used in
- recipe "A picture in dots"
- example "Volumes: the fire in house colours"
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "A photo engraved in lines"
