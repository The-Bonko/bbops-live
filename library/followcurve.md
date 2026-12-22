# followcurve: Follow Curve
Shelf: Points

Takes every point along a curve: the first point along the first path, the second along the second. Wire the points into "points" and a Shape, an SVG In or any other curves into "curves". It runs on the clock, at "speed"; with "by: amount" a slider says how far they are, and with "by: name" every point reads its own number, such as the "t" of a Stagger, so they leave one after another. Curves that bring their own times (a Grid Route) keep to them, so all points move on one beat; along other curves everyone goes at an even speed. How far a point is (0 where it leaves, 1 where it arrives) goes along as a number, "walk", for a Point Style or a Letter Swap behind it.

## In
- points (points): the points that go: the letters of a Text, a Point Pattern
- curves (curves): where they go along: every path is the way of one point
- time (value): for "by: clock": the seconds it counts on, when it is another time than the clock, such as the seconds since a click
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- by = "clock" (one of clock | amount | name): what moves them: the clock, the slider "amount", or a number of every point
- speed = 4 (0.01 to 100): how fast they go: in steps of 100 pixels per second, or in cells per second along the ways of a Grid Route
- amount = 0.5 (0 to 1): how far they are: 0 at the start, 1 at the end
- own = "t" (text): for "by: name": the name of the number that says how far a point is, from 0 to 1. A Stagger writes "t"
- start = 0 (-600 to 600): how many seconds they wait before they go
- then = "again" (one of stay | back | again | back and again): what happens at the end: they stay, go back the way they came, start again, or go back and start again
- rest = 0 (0 to 600): how many seconds they rest before they go back or start again
- hop = 0 (0 to 1): 0 goes on evenly, 1 stops for a moment at every corner
- turn = "keep" (one of keep | along): "along" turns every point the way its curve runs, "keep" leaves it upright
- which = "row" (one of row | name): which curve a point takes: the one with the number of its row, or the one a number of the point says (0 is the first)
- path = "path" (text): for "which: name": the name of that number
- more = "share" (one of share | stay): for points without a curve of their own: they share the curves, from the first one on, or stay where they are
- name = "walk" (text): the name of the number that says how far a point is on its way
