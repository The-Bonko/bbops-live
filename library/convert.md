# convert: Convert
Shelf: Utility

Turns one type into another. To mono: the brightness of a picture, or x of a direction; "channel" picks one channel instead. To vector: (x, x) from a number, red and green from a picture. To color: white with that coverage from a number, (x, y, 0) from a direction.

## In
- source (any): what to turn into another type
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- to = "mono" (one of mono | vector | color): the type that comes out
- channel = "auto" (one of auto | red | green | blue | alpha | length): to mono: this channel instead of the brightness (red and green are x and y of a direction)

## Used in
- recipe "A picture in dots"
- example "Volumes: the fire in house colours"
- example "A photo engraved in lines"
