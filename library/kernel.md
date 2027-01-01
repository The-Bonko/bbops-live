# kernel: Kernel
Shelf: Utility

Your own lines of WGSL, like a wrangle. You have a, b, c, d (the inputs here, vec4f), p (the place in cells), px (the place in CSS pixels), t (seconds), k1 and k2 (the sliders), and A(q) … D(q) to ask an input at another place. End with return vec4f(…). bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line. Functions of your own (fn name(x: f32) -> f32 { … }) go before the lines that use them. With language: shadertoy the code is a Shadertoy (mainImage). Units: a place is in cells, and U.cell is the CSS pixels of a cell, so 10 pixels is 10.0 / U.cell. U.grid is the canvas in cells, so p / U.grid runs from 0 to 1 (the x, y and pos of a Pointer), and U.grid.x / U.grid.y is its shape. U.view is the canvas in CSS pixels, U.render in pixels of the picture. U.pointer is the mouse in cells, U.pointerDown 1 while it is pressed, U.dt the seconds of one step. A colour comes in with its coverage multiplied in (premultiplied). A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range: every number somebody may want to move gets a name, and nobody has to read the code to tune it. As inputs for a wire they are "p:n1", "p:n2" ... in the order the code names them. Give the node a "title" that says what it makes.

## In
- a (any): a in your code, and A(q) at another place
- b (any): b in your code, and B(q) at another place
- c (any): c in your code, and C(q) at another place
- d (any): d in your code, and D(q) at another place
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- code = "return a;" (text): the lines of WGSL; the last one returns a vec4f
- language = "wgsl" (one of wgsl | shadertoy): how the code is written: wgsl (the lines of a kernel), or shadertoy (GLSL with mainImage(out vec4 fragColor, in vec2 fragCoord), iTime, iResolution, iMouse, and texture(iChannel0, uv) for the input a). What it cannot carry over is said on the node: a struct, an array, out parameters, switch, iDate, texelFetch, the other buffers
- gives = "color" (one of color | mono | vector): what your code returns: a picture, one number (in all four), or a direction (x, y)
- names = "" (text): names for the inputs, with commas: "ink, flow" names a ink and b flow. In the code ink is then what a is, and ink_at(q) what A(q) is; the name stands on the port
- k1 = 0.5 (0 to 1): a number for your code
- k2 = 0.5 (0 to 1): a second number

## Used in (11, the recipes and the smallest first)
- example "Life: cells that are born and die by their neighbours"
- example "LOUDER: rows of type that swell with the music"
- example "Hair that swings, and the mouse combs it"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Kinetic type: three arrangements of one word, without keys"
- example "Rubber: rings of words that you pull open"
- example "Smoke: light smoke that rises around two lime shapes, on deep green"
- example "Living Paint: the canvas that is never finished, a word is painted, dries, pales and grows branches"
- example "Caustics: the light that one glass ring bends together, on orange"
- example "Dispersion: a gem that splits light into a rainbow"
- example "Goop: balls that melt into each other"
