# cues: Cues
Shelf: Points

Says which of a set of points is "now", by a time in seconds that each of them carries: the lines of a song, the captions of a film, the steps of a talk. Make the rows in a Table with a column "time" and a column "label" (or paste an LRC, SRT or WebVTT file into it as it is), wire its points into this node and into "data" of a Text, set "rows" of that Text to "one" and wire "row" into its "row": it shows each line when its time has come. "since" (seconds since the line began) and "progress" (0 at its start, 1 when the next one comes) drive how it comes in, and "on" is 0 before the first line. Without a wire in "time" it follows the clock of the project; wire the place of a film or of a sound in to follow that.

## In
- points (points): the rows, each with its time in seconds as a number of its own: the points of a Table
- time (value): the clock it follows, in seconds. Nothing wired: the time of the project
- every slider with a number, as "p:<name>"

## Out
- row (value)
- since (value)
- progress (value)
- on (value)

## Sliders (name = start value, range)
- by = "time" (text): the name of the number that holds the time of a row, in seconds (a, b, c or d: that number itself)
- offset = 0 (-3600 to 3600): seconds everything comes later; below 0 earlier
- last = 4 (0.1 to 600): how many seconds the last row takes, for its "progress": no row comes after it

## Used in (1, the recipes and the smallest first)
- recipe "Lines on their time"
