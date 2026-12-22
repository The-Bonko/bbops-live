# pointmatch: Point Match
Shelf: Points

Says who goes where. It gives the points of "places", but in the rows of "who goes": row 5 is the place for point 5. Wire that into the "target" of a Point Blend and every point goes to its own place. By the row, to the same letter (one sentence becomes another made of the same letters), to the nearest free place (short ways that hardly cross), or to a place with the same number under a name. Nobody shares a place unless "more" says so; who has none gets a point of size 0, which a Point Blend leaves where it is.

## In
- points (points) "places": where they can go: the points of a Text, a Point Pattern or a Curves to Points
- who (points) "who goes": the points that go there, the same that go into the Point Blend
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- by = "nearest" (one of row | same letter | nearest | name): which place belongs to a point: the one in the same row, one with the same letter, the nearest that is free, or one with the same number under a name
- name = "word" (text): for "name": that name, on both sides. "word" sends the letters of the first word to the first word. A Text gives "word", "line", "place" and "advance", a Curves to Points "along" and "path"
- more = "stay away" (one of stay away | share a place | use every place): for when it does not come out even. "stay away": who finds no place has none. "share a place": they go to a place that is taken. "use every place": who finds none takes one that is left, and places nobody goes to come as extra points at the end
