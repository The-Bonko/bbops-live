# fluidsurface: Fluid Surface
Shelf: Points

Makes one liquid skin out of points: water, paint, goo. Any points will do, standing still or in a block. Make "size" so large that the balls overlap, then raise "smooth" until they melt. Wire a picture into "behind" to look through it: the thicker the fluid, the more it bends, colours and blurs that picture. It covers only the fluid: put it over a background with a Blend. "surface" is the fluid with its look but without its light, for a Shade that lights it together with other surfaces ("light" and "behind" then go into that Shade). The other outputs are the surface without the light, to give it a look of your own: "depth" and "normal" after the smoothing, "thickness", and "mask" where there is fluid, for another Shade, a Depth Composite or any other node. Dive in to see the small nodes it is made of.

## In
- points (points): the points the fluid is made of; their colour is its colour
- behind (color): what lies behind the fluid, seen through it and bent. Nothing wired: the fluid is not see-through, like paint
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- light (light): a Light, or a row of Lights, with a place and a z. Nothing wired: a light from the top left
- around (color): a panorama of what is all around, which the fluid mirrors at its rim ("fresnel"): its width is once around, its middle row the horizon. Show the same panorama behind the fluid with a Panorama node into "behind". Nothing wired: a plain colour
- picture (color): a picture to lay on the fluid, an Image or any other: every point shows it where the point was made (its home), and the skin carries that place along, so a photo or a logo pours, spreads and folds with the liquid, as sharp as the picture where it is not stretched. It takes the place of the colours of the points. Nothing wired: their colours
- every slider with a number, as "p:<name>"

## Out
- out (color)
- surface (surface)
- depth (mono) "depth"
- normal (color) "normal"
- thickness (mono) "thickness"
- mask (mono) "mask"
- material (mono) "material"

## Sliders (name = start value, range)
- size = 1.5 (0.1 to 20): how large the ball around every point is, in sizes of the point. Larger closes the holes between points that lie apart, and those holes are what flickers
- smooth = 30 (0 to 200): how far the balls melt into each other, in pixels: about the size of a ball. 0 shows the loose balls
- join = 60 (1 to 1000): how far apart in depth two parts may lie and still be one skin, in pixels. Keep it larger than a ball: below that every ball is a skin of its own, with a dark rim, and a high "smooth" makes flat blocks of them
- gloss = 0.8 (0 to 5): how strong the shine of the lamps is
- fresnel = 0.8 (0 to 3): how strongly it mirrors what is around it at its rim
- clear = 0.85 (0 to 1): how much of the picture in "behind" you see through it; it needs a wire into "behind"
- refraction = 50 (-500 to 500): how far it bends what is behind it, in pixels
- haze = 16 (0 to 200): how blurry what is behind it gets where it is thick, in pixels; 0 is as clear as glass
- reach = 80 (1 to 5000): how thick it is, in pixels, where what is behind it takes on the colour of the points; thinner is clearer, thicker is darker
- close = 12 (0 to 100): how wide a hole in the skin may be and still be closed, in pixels: the gaps in a thin sheet of drops that fly apart. The outline and loose drops stay as they are. 0 closes nothing
- tone = "off" (one of off | film | true | open): how the light becomes a picture, the same as on a Shade. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip
- exposure = 0 (-8 to 8) [only when tone is film or true or open]: the light of this node brighter or darker, in stops: +1 is twice the light
- material = "" (text): the name of a number on the points that says which material a point is, such as the "material" a Point Attribute wrote: 0 on one paint, 1 on the other. The output "material" is then that number over the skin, as smooth as its colours: wire it into the "look mask" of a Surface behind "surface", and the fluid has one look where it is 0 and another where it is 1. Empty: no such picture
- grid = "fine" (one of fine | full): how fine the skin is worked out: "fine" has a texel for every pixel of the page, "full" a quarter of those, for a slow computer: softer at the rim, and about a quarter of the cost

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"tone":"film"}

## Presets
- Water: {"size":1.7,"smooth":36,"gloss":1.2,"refraction":70,"fresnel":1,"clear":0.95,"reach":220,"haze":6}
- Syrup: {"size":2,"smooth":50,"gloss":1.4,"refraction":90,"fresnel":0.6,"clear":0.8,"reach":110,"haze":26}
- Paint: {"size":1.9,"smooth":44,"gloss":0.9,"fresnel":0.25,"clear":0}
- Beads: {"size":1,"smooth":3,"join":10,"gloss":1.6,"fresnel":1.2,"reach":120,"haze":0}

## Used in (7, the recipes and the smallest first)
- recipe "A drop of liquid"
- example "Poured photo: a photo of a heron as a thick sheet of liquid that stands on the floor, sags and spreads out, the picture stretching and folding with it, on lavender"
- example "Marbled pour: a word of ink with lime veins that falls and splashes into a puddle, the veins folding with it, on lavender"
- example "Pop: orange letters of liquid that fall into a glass, on lavender"
- example "Pudding: letters of jelly that drop, wobble and give way to a ball under the pointer"
- example "Water: clear water that splashes into a blue dish, with the light it bends"
- example "Paint box: cyan, yellow, magenta and a covering white that a stick stirs, mixing as paint does and not as light, on lavender"
