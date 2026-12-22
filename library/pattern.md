# pattern: Point Pattern
Shelf: Points

Makes points in a pattern. Flat, in the plane of the canvas: a grid, a hex grid, a line, a circle, rings around each other, a spiral, a filled disc, or spread at random. Or in space: a sphere, a grid with layers, a helix, spread in a box ("random 3d") or in a ball. Put a Camera after those, or the depth does not show. Points are no picture by themselves: wire them into Render Points, or press Display on this node to see them as they are (a preview of the moment).

## In
- nothing
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- pattern = "grid" (one of grid | hex | line | circle | rings | spiral | disc | random | sphere | grid 3d | helix | random 3d | ball): how the points lie; "rings" are circles around each other, and the last five are shapes in space
- columns = 24 (1 to 400): for "grid" and "hex": points next to each other
- rows = 14 (1 to 400): for "grid" and "hex": points below each other
- layers = 10 (1 to 200) [only when pattern is grid 3d]: for "grid 3d": points behind each other
- count = 600 (1 to 1048576): for every other pattern: how many points
- rings = 6 (1 to 200) [only when pattern is rings]: for "rings": how many circles there are around the point in the middle
- each = 6 (1 to 60) [only when pattern is rings]: for "rings": how many points every next ring has more. 6 keeps them equally far apart
- turns = 4 (0 to 60): for "spiral" and "helix": how many times it goes round
- x = 50 (0 to 100): centre, in % of the canvas width
- y = 50 (0 to 100): centre, in % of the canvas height
- width = 80 (0 to 300): in % of the canvas height
- height = 80 (0 to 300): in % of the canvas height
- depth = 80 (0 to 300) [only when pattern is sphere or grid 3d or helix or random 3d or ball]: how deep it is, in % of the canvas height (a sphere and a helix are as deep as they are wide)
- size = 3 (0.5 to 100): radius of a point, in pixels
- colour = [1,1,1] (a list of 3): the colour of every point
- budget = "as it says" (one of as it says | by target): how many points "count" means. "by target": that many on the Desktop target, a twelfth on Web (a phone) and a third more on Render. Fewer points are larger, so they cover as much
- seed = 1 (0 to 99): for "random" and "ball": another seed, other places

## Used in
- recipe "A flock of points"
- recipe "Hair that swings"
- recipe "Lines that flow"
- recipe "A landscape of points"
- recipe "Shapes that open one after another"
- recipe "Shapes that answer the mouse"
- recipe "Trails of light"
- recipe "Beads in the light"
- recipe "A drop of liquid"
- recipe "A grid that makes way for the mouse"
- example "Points with memory: a picture that lets go"
- example "Points with memory: a crowd that makes room"
