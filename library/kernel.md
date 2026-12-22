# kernel: Kernel
Shelf: Utility

Your own lines of WGSL, like a wrangle. You have a, b, c, d (the inputs here, vec4f), p (the place in cells), px (the place in CSS pixels), t (seconds), k1 and k2 (the sliders), and A(q) … D(q) to ask an input at another place. End with return vec4f(…). Write every number with a point (2.0) and give every let and var a type: let x: f32 = …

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
- gives = "color" (one of color | mono | vector): what your code returns: a picture, one number (in all four), or a direction (x, y)
- k1 = 0.5 (0 to 1): a number for your code
- k2 = 0.5 (0 to 1): a second number

## Used in
- example "Kinetic type: three arrangements of one word, without keys"
- example "LOUDER: rows of type that swell with the music"
- example "Goop: balls that melt into each other"
- example "Melting grid: one ball, repeated"
