# phases: Phases
Shelf: Points

One time becomes a few movements after each other. Write them as "spin 0.6, stretch 0.4, rest 0.2": a name and a length, and an ease behind it if that one is to be another. Each goes from 0 to 1 in its own part of the time; "overlap" lets the next start before the one before it is done, and "rest" only waits. Of points it writes every phase as a number by its name, read from a number of each point: the "t" of a Stagger (with "of: the whole") or its seconds ("gives: seconds"), so every letter goes through the phases in its own time. A Point Style reads a phase by its name. Of one time, wired into "time" (a Keys, a Time, the "click" of a Pointer), it gives the first four phases as values.

## In
- points (points): the points that go through the phases, each in its own time (optional)
- time (value): the time for the values, and for points with "from: time": the clock when nothing is wired in, or the seconds since a click
- every slider with a number, as "p:<name>"

## Out
- out (points)
- p1 (value)
- p2 (value)
- p3 (value)
- p4 (value)

## Sliders (name = start value, range)
- phases = "spin 0.6, stretch 0.4, rest 0.2" (text): the phases after each other: a name, a length and, if you like, an ease of its own (linear, smooth, ease out, overshoot, bounce), with a comma between them. "rest" only waits
- from = "name" (one of name | time): of points, the time of each point: a number on it by its name (the "t" or the seconds of a Stagger), or the one "time" for all
- name = "t" (text): for "from: name": the number each point goes by, as a Stagger writes it
- scale = "seconds" (one of seconds | the whole): what the lengths are: seconds, or parts of the whole, for a number that goes from 0 to 1 (the "t" of a Stagger)
- overlap = 0 (0 to 0.95): how much of a phase the next one starts early: 0 after each other, 0.5 halfway
- ease = "smooth" (one of linear | smooth | ease out | overshoot | bounce): how a phase goes from 0 to 1, for every phase that names no ease of its own
- tempo = 1 (0.05 to 10): how fast all of it goes: 2 is twice as fast
- then = "stay" (one of stay | again): at the end: stay there, or start again after "rest"
- rest = 0.5 (0 to 60): for "again": seconds of rest before it starts again (in the units of the lengths)
- vary = 0 (0 to 1): how much every point has a character of its own: its own tempo, its own start (and its own spring), the same every time for the same "seed"
- seed = 1 (0 to 99): another seed: another character for every point with "vary"

## Used in (1, the recipes and the smallest first)
- recipe "Spin, then grow"
