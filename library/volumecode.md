# volumecode: Volume Code
Shelf: Volume

Your own shape, written as a distance: a few lines of WGSL that say how far a place is from its surface. For shapes that are in no list: a mushroom, a cloud, a little figure. You have q (the place: 0 in the middle of the shape, y up, in % of the canvas height) and t (seconds), and you set d (the distance, negative inside). Set col for a colour and look for a material (CLAY, PLASTIC, CHROME, GLASS). Helpers: sdSphere(q, r), sdEllipsoid(q, r3), sdBox(q, half3), sdRoundBox(q, half3, r), sdCapsule(q, a, b, r), sdCone(q, a, b, ra, rb), sdTorus(q, ring, tube), sdCylinder(q, halfHeight, r), sdPlane(q, level), smin(a, b, k) and smax(a, b, k) for rounded joins, nearer(a, b, k) to mix colours along a join, turnX, turnY, turnZ(q, degrees). With a volume wired in, prev(q) is its distance at q and prevDensity(q) its density, at any place: behind a Block Begin that is the block one step ago, so prev(q + vec3f(1.0, 0.0, 0.0)) is the neighbour to the right. Set density for smoke or a rule of your own. A number written as {name 40} becomes a slider with that name (eight at most); {name 40 0 200} gives it a range. bbops fills in what WGSL wants beyond that: the type of a let or var, the point of a whole number (let r = 2 * x is fine), vec3<f32> as vec3f, a name WebGL2 keeps for itself; and it says a name or function it does not know on the node, with its line.

## In
- volume (volume): optional: a volume the code can ask with prev(q) (its distance) and prevDensity(q). Behind a Block Begin that is what the block held one step ago
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- code = "// a mushroom\nlet cap: f32 = max(sdEllipsoid(q - vec3f(0.0, 8.0, 0.0), vec3f({width 22}, 14.0, {width 22})), -sdPlane(q, 6.0));\nlet stem: f32 = sdCapsule(q, vec3f(0.0, -18.0, 0.0), vec3f(0.0, 8.0, 0.0), {stem 6});\nd = smin(cap, stem, {melt 4});\ncol = mix(vec3f(0.93, 0.89, 0.92), vec3f(1.0, 0.36, 0.2), nearer(cap, stem, 4.0));" (text): the WGSL that sets d, the distance from q to the surface of your shape; see the help of this node for what you have
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- scale = 1 (0.01 to 20): how large the whole shape is: 2 is twice as large
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- roll = 0 (-180 to 180): in the plane of the canvas, in degrees
- careful = 1 (0.2 to 1): makes a ray take smaller steps: lower it when the shape shows holes or rings, which happens when your distance is larger than the true one (after bending or stretching q)
- material = "none" (one of none | clay | soft plastic | chrome | glass | own): what this shape is made of, for a Shade behind a Volume Surface. "none": it takes the look of that Shade, as every shape did. Clay, soft plastic, chrome and glass are ready-made; "own" gives it sliders of its own. So one Shade lights a chrome ball beside a clay one, and in a rounded join (Volume Combine) the two flow into each other. A Surface node behind the Volume Surface takes the place of all of them
- gloss = 0.6 (0 to 3) [only when material is own]: for "own": how strong its highlight is. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- rough = 0.4 (0.05 to 1) [only when material is own]: for "own": how wide its highlight is: low is polished, high is dull. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- metal = 0 (0 to 1) [only when material is own]: for "own": how much of a metal it is: it mirrors what is around it in its own colour. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front
- clear = 0 (0 to 1) [only when material is own]: for "own": how far you look through it, as through glass. A field wired into it is read at every place of the shape: a Falloff in space where the place is, any other field at its x and y, as seen from the front

## Used in (1, the recipes and the smallest first)
- example "Mushrooms: a shape written as code"
