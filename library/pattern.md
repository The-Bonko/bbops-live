# pattern: Point Pattern
Shelf: Points

Makes points in a pattern. Flat, in the plane of the canvas: a grid, a hex grid, a line, a circle, rings around each other, a spiral, a filled disc, or spread at random. Or in space: a sphere, a grid with layers, a helix, spread in a box ("random 3d") or in a ball. Put a Camera after those, or the depth does not show. Points are no picture by themselves: wire them into Render Points, or press Display on this node to see them as they are (a preview of the moment).

## In
- nothing
- every slider with a number, as "p:<name>", but columns, rows, wind, layers, count, rings, each

## Out
- out (points)

## Sliders (name = start value, range)
- pattern = "grid" (one of grid | hex | line | circle | rings | spiral | disc | random | sphere | grid 3d | helix | random 3d | ball | cylinder): how the points lie; "rings" are circles around each other, and the last six are shapes in space. "cylinder" is a grid rolled up, rows and columns, for a Render Sheet: type round a drum or along a ribbon
- columns = 24 (1 to 400) [takes no wire]: for "grid" and "hex": points next to each other; for "cylinder": points around it
- rows = 14 (1 to 400) [takes no wire]: for "grid" and "hex": points below each other; for "cylinder": points from the top down
- wind = 1 (1 to 20) [takes no wire] [only when pattern is cylinder]: for "cylinder": how many times the columns go round. 1 is a drum; more is a ribbon that winds up, as high as "height" in all
- layers = 10 (1 to 200) [takes no wire] [only when pattern is grid 3d]: for "grid 3d": points behind each other
- count = 600 (1 to 1048576) [takes no wire]: for every other pattern: how many points
- rings = 6 (1 to 200) [takes no wire] [only when pattern is rings]: for "rings": how many circles there are around the point in the middle
- each = 6 (1 to 60) [takes no wire] [only when pattern is rings]: for "rings": how many points every next ring has more. 6 keeps them equally far apart
- turns = 4 (0 to 60): for "spiral" and "helix": how many times it goes round
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 80 (0 to 300): in % of the canvas height
- height = 80 (0 to 300): in % of the canvas height
- depth = 80 (0 to 300) [only when pattern is sphere or grid 3d or helix or random 3d or ball or cylinder]: how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)
- size = 3 (0.5 to 100): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of every point
- budget = "as it says" (one of as it says | by target): how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much
- seed = 1 (0 to 99): for "random" and "ball": another seed, other places

## Used in (52, the recipes and the smallest first)
- recipe "Beads in the light"
- recipe "A drop of liquid"
- recipe "A grid that makes way for the mouse"
- recipe "Hair that swings"
- recipe "Shapes that open one after another"
- recipe "Dots that ripple from a click"
- recipe "Type around a cylinder"
- recipe "Type on a ribbon in space"
- recipe "Letters on a helix in space"
- recipe "Real letters round a drum"
- recipe "Glass that follows its points"
- recipe "Lines that flow"
- and 40 more
