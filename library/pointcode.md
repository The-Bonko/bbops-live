# pointcode: Point Code
Shelf: Points

Your own lines of WGSL for every point, like a wrangle. Change q, the point: q.pos (x, y and z in cells; a number of pixels / U.cell is in cells), q.size (in cells), q.col (colour times coverage), q.turn (radians), q.vel, q.age, q.life, q.nrm and q.home. @name is a number of the point by its name: @hover reads one, @wave = 0.5; makes one for the nodes after it. In a block a number is kept from step to step: begin with if (q.age <= dt) { @sum = 0.0; }. You also have i (the row number, from 0u), row (0 at the first point, 1 at the last), n (how many), t (seconds), dt (seconds per step, in a block), px (its place in pixels), U.grid (the canvas in cells: its middle is U.grid * 0.5, so a place in % of the canvas is U.grid * vec2f(x, y) * 0.01; U.cell is how many pixels a cell is), k1 and k2 (the sliders), a and b (the pictures at the point), A(place) and B(place) for a picture at another place in cells, P(j) for the point of row j as it came in, and rnd(i, 1u, 2u) for a chance. With points wired into "others": O(j) is its point of row j and On how many it has (a second set to look at: a crowd, targets, the points of another Text). The visitor: U.pointer (where the mouse or finger is, in cells, as q.pos.xy), U.pointerVel (cells per second), U.pointerOn (1 while it is over the page), U.pointerDown (1 while pressed), U.pressAt and U.releaseAt (the second it went down and up: t - U.pressAt is how long ago), U.level, U.bass, U.mid and U.high (the sound, 0 to 1). bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line. A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range: every number somebody may want to move gets a name. As inputs for a wire they are "p:n1", "p:n2" ... in the order the code names them. Give the node a "title" that says what it does.

## In
- points (points): the points your code runs on, one by one
- a (any): a picture: "a" in your code is what it is at the point, A(place) what it is somewhere else
- b (any): a second picture: "b" and B(place)
- others (points): optional: a second set of points to look at, O(j) and On in your code (the code runs on "points", one by one)
- every slider with a number, as "p:<name>"

## Out
- out (points)

## Sliders (name = start value, range)
- code = "q.pos.y = q.pos.y + sin(row * 6.2831853 + t) * 60.0 * k1 / U.cell;" (text): the lines of WGSL that run for every point; q goes on to the next node by itself
- k1 = 0.5 (-10 to 10): a number for your code
- k2 = 0.5 (-10 to 10): a second number
- names = "" (text): names for the two pictures, with commas: "ink, flow" names a ink and b flow. In the code ink is then what a is, and ink_at(place) what A(place) is; the name stands on the port

## Used in (6, the recipes and the smallest first)
- example "A pattern on a pattern: a line of points copied onto every point of a grid, each turned and grown where a Falloff passes"
- example "Veins: points that follow their own trail into veins"
- example "Model baked: two hundred copies of one mushroom, its mesh made once and drawn as triangles"
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
