# links: Links
Shelf: Points

Joins points in pairs: every point to the next one, to one hub, to the rows a column of a Table names, or to its nearest neighbours. Every link is a point of its own that carries "from" and "to" (the rows it joins) and "length" (how far apart they belong). Wire the points as they are born, in front of the Points Begin. Wire the links into a Hold Together on "links", which keeps the pairs together in the block, and into a Link Lines, which draws them.

## In
- points (points): the points to join, as they are born: a Table, a Point Pattern, the points of a Text
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- join = "chain" (one of chain | loop | hub | columns | nearest): "chain": every point to the next one (points with another "path" are not joined). "loop": the same, and the last back to the first. "hub": every point to the point of row "hub". "columns": every point to the rows that its numbers in "columns" name, counted from 1 (0 is none), as a Table gives them. "nearest": every point to the nearest points around it where they were born
- hub = 1 (1 to 1048576): for "hub": the row of the point all others hang on, counted from 1
- columns = "to" (text): for "columns": the names of up to three columns of a Table, with commas between them, that each say which row this row is joined to
- nearest = "2" (one of 1 | 2 | 3 | 4): for "nearest": to how many of its nearest points every point is joined
- reach = 0 (0 to 4000): for "nearest": no link is longer than this, in pixels; 0 has no limit
- live = "off" (one of off | on): for "nearest": "on" finds the nearest points again in every step, as the points are now, so links come and go as points move: a plexus. Wire the points that move (out of a Points End) and set a "reach": it looks only that far, through a grid of cells of "reach" wide that counts eight points a cell. A pair is joined once, also when both are among the nearest of the other
- length = 0 (0 to 4000): how far apart a pair belongs, in pixels. 0: as far as they are apart where they are born, and never closer than "room" says
- room = 1.2 (0 to 10): a pair is never closer than their two sizes together, times this: so discs on a link do not lie in each other. 0 lets them
- scale = 1 (0 to 4): makes every length that much longer or shorter

## Used in
- example "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map"
- example "Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to"
- example "Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it"
