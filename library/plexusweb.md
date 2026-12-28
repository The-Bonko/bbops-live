# plexusweb: Plexus
Shelf: Recipes

Drifting points, each linked to its nearest within "reach" as they move, with faint triangles between three that are linked to each other. Move the mouse through it and the points are pushed the way it goes. Inside are a Point Pattern, a Points block with a Point Force and a Point Collide on wrap, Links on nearest and live, two Link Lines (lines and triangles), a Render Lines, a Render Sheet and a Render Points: press I to see them, and "Make editable" to lay the points on a Text or a photo instead.

## In
- nothing
- every slider with a number, as "p:<name>", but points

## Out
- out (color)
- points (points)

## Sliders (name = start value, range)
- points = 360 (3 to 20000) [takes no wire]: how many points drift
- reach = 150 (1 to 1000): how long a link can be, in pixels: a link fades out before it breaks
- nearest = "3" (one of 1 | 2 | 3 | 4): to how many of its nearest points every point is linked
- fill = 0.16 (0 to 1): how strong the triangles between three linked points are: 0 none
- drift = 60 (0 to 600): how hard the slow curl pushes the points
- colour = [0.8667,1,0.4588] (a list of 3): the colour of the points, the lines and the triangles
- ground = [0.0314,0.0353,0.0431] (a list of 3): the colour behind it

## Presets
- Network: {}
- Constellation: {"points":90,"reach":260,"nearest":"2","fill":0}
- Web: {"points":1200,"reach":80,"nearest":"4","fill":0.08}
- Crystal: {"points":220,"reach":220,"nearest":"4","fill":0.45,"drift":12}
