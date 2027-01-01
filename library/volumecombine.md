# volumecombine: Volume Combine
Shelf: Volume

Joins volumes, two or up to twelve in one node (a new input shows when the last one is wired): all together, only where they overlap, the first without the second, or both with a rounded join. The density (smoke) follows, without the rounding. Each keeps its own colour, which flows over in a rounded join; the other rows come from "a".

## In
- a (volume): the first volume
- b (volume): the second volume
- c (volume): one more volume: it joins as "b" does, after the ones above it
- d (volume): one more volume: it joins as "b" does, after the ones above it
- e (volume): one more volume: it joins as "b" does, after the ones above it
- f (volume): one more volume: it joins as "b" does, after the ones above it
- g (volume): one more volume: it joins as "b" does, after the ones above it
- h (volume): one more volume: it joins as "b" does, after the ones above it
- i (volume): one more volume: it joins as "b" does, after the ones above it
- j (volume): one more volume: it joins as "b" does, after the ones above it
- k (volume): one more volume: it joins as "b" does, after the ones above it
- l (volume): one more volume: it joins as "b" does, after the ones above it
- mask (volume): for "morph": where it is b already. Inside this shape the morph is as far as "amount" says, outside it fades back to a over "feather": move the mask through a word and it changes letter by letter. For "subtract" with "only": where b is cut out (a shape, or the density of a Volume Measure). Nothing wired: everywhere
- every slider with a number, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- mode = "union" (one of union | intersect | subtract | smooth | smooth subtract | smooth intersect | morph | push | avoid | emboss | groove): both shapes, only where they overlap, a without b, or both with a rounded join. "smooth subtract" and "smooth intersect" cut with a rounded edge. "morph" goes from a to b with "amount": one shape that becomes the other. Four ops of modelling, each with "smooth" as its size: "push" presses b into a as a dent with a rim of what it pushed away (b itself is not seen), "avoid" lets a make way around b with a gap, "emboss" raises the outline of b out of the surface of a, "groove" cuts it in. Every input from b on can also have an op and a blend of its own ("Inputs")
- amount = 0.5 (0 to 1) [only when mode is morph]: for "morph": 0 is a, 1 is b, in between a shape between the two. Colours and materials go along
- smooth = 30 (0 to 400): for "smooth": how wide the rounded join is, in pixels. For "push" how wide the dent and its rim are, for "avoid" the gap, for "emboss" how high it rises and for "groove" how deep it cuts
- only = "everywhere" (one of everywhere | inside the mask | by the density of the mask) [only when mode is subtract]: for "subtract": where b is cut out of a. "everywhere": as a plain subtract. "inside the mask": only inside the shape in "mask", fading out over "feather". "by the density of the mask": as deep as the density of "mask" says, 0 nothing and 1 all of b: a Volume Measure on "edges" in "mask" cuts b out of the edges only (Edge Damage)
- spread = 1 (0.01 to 100) [only when mode is subtract, only is by the density of the mask]: for "by the density of the mask": the shortest way, in % of the canvas height, over which that density can go from 0 to 1. A ray takes smaller steps by it: too much and the cut shows holes, too little and it costs more steps
- feather = 40 (1 to 1000): for "mask": over how far outside the mask it fades, in pixels. Little of it is a steep rim, and costs more steps
- opb = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "b" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendb = 20 (0 to 400) [only when opb is union or subtract or intersect or push or avoid or emboss or groove]: for "op b": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opc = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "c" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendc = 20 (0 to 400) [only when opc is union or subtract or intersect or push or avoid or emboss or groove]: for "op c": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opd = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "d" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendd = 20 (0 to 400) [only when opd is union or subtract or intersect or push or avoid or emboss or groove]: for "op d": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- ope = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "e" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blende = 20 (0 to 400) [only when ope is union or subtract or intersect or push or avoid or emboss or groove]: for "op e": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opf = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "f" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendf = 20 (0 to 400) [only when opf is union or subtract or intersect or push or avoid or emboss or groove]: for "op f": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opg = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "g" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendg = 20 (0 to 400) [only when opg is union or subtract or intersect or push or avoid or emboss or groove]: for "op g": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- oph = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "h" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendh = 20 (0 to 400) [only when oph is union or subtract or intersect or push or avoid or emboss or groove]: for "op h": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opi = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "i" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendi = 20 (0 to 400) [only when opi is union or subtract or intersect or push or avoid or emboss or groove]: for "op i": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opj = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "j" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendj = 20 (0 to 400) [only when opj is union or subtract or intersect or push or avoid or emboss or groove]: for "op j": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opk = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "k" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendk = 20 (0 to 400) [only when opk is union or subtract or intersect or push or avoid or emboss or groove]: for "op k": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep
- opl = "as mode" (one of as mode | union | subtract | intersect | push | avoid | emboss | groove): how "l" joins what comes before it: "as mode" as "mode" says, or an op of its own. "union" adds it, "subtract" cuts it out, "intersect" keeps only where both are, "push" presses it in as a dent with a rim, "avoid" lets the rest make way around it, "emboss" raises its outline out of the surface, "groove" cuts its outline in
- blendl = 20 (0 to 400) [only when opl is union or subtract or intersect or push or avoid or emboss or groove]: for "op l": how soft that join is, in pixels; 0 is a sharp edge. For "push" how wide the dent is, for "avoid" the gap, for "emboss" how high and for "groove" how deep

## Used in (37, the recipes and the smallest first)
- recipe "A morph that wipes through"
- recipe "One solid, two letters"
- example "Model: a jar of shapes with two handles, a carved band and a cutaway that shows its wall"
- example "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back"
- example "Meltdown: a word runs out into a puddle"
- example "Volume Fold: a ball and a ring folded into a crystal that slowly unfolds"
- example "Marbles: seven hundred balls of glass on the points of a Scatter, each one exact"
- example "Word morph: one word becomes another"
- example "Mesh In: a model of your own in the light"
- example "Deform: a word that is wrung, slowly"
- example "Cloth: a striped cloth that falls over a ball, on lilac"
- example "Outline and Screen AO: soft shapes in ink, their folds darkened from the depth alone"
- and 25 more
