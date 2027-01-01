# time: Time
Shelf: Generate

Seconds since the start. "day" is the time on the wall, in seconds since midnight, and "left" the seconds until a moment: wire one into "a" of a Text and write {a:HH:mm:ss}. Both follow the clock of the computer; a render starts at the time you give, so it can be made again.

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (value)
- day (value)
- left (value)

## Sliders (name = start value, range)
- speed = 1 (0 to 10): how fast it counts
- moment = "2027-01-01 00:00" (text): for "left": the moment it counts down to, as 2027-01-01 00:00. Only a time, as 18:00, is the next time it is that late
- starts = "12:00" (text): for "day" and "left" in a render: the time at its first picture, as 12:00 or 2026-12-31 23:59:50. Without a date it is the day of the moment

## Used in (11, the recipes and the smallest first)
- recipe "A countdown"
- recipe "Every third line the other way"
- recipe "A soft 3D shape on a floor"
- recipe "Gears that turn"
- example "Countdown: digits that stretch on every tick"
- example "Cache: two galaxies, worked out once"
- example "Charts: a poster with one big number, and the week in bars beside it"
- example "Feedback in a block: a square that repeats itself into a tunnel"
- example "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches"
- example "Sand, gold and glass on music"
- example "Tiles: a wall that turns over into another picture"
