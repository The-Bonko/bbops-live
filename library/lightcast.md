# lightcast: Light Cast
Shelf: Light

Lights a flat picture as if it had relief: "height" says how high every place stands (white is high), and the node works out the slopes, the shadows that high parts cast, a gloss and soft light from the sky. Letters or a Shape as height give depth and a cast shadow at once; a Blur in front rounds the edges. Without a Light it uses a light of its own (a sun); wire a Light into "light" to place lamps yourself. Without "height" the brightness of the source is the height.

## In
- source (color): the picture that is lit: its colours are the colours of the surface. Nothing wired: light grey
- height (mono): how high every place stands: 0 is the canvas, 1 is "depth" above it
- normal (vector): optional: the slope yourself, as a direction (x, y) between -1 and 1. Without it the slope comes from the height
- light (light): a Light, or a row of Lights. Nothing wired: the default light of this node
- gloss (mono) "mask": where it shines: 1 is all of "specular", 0 is mat. "wet" of a Wet Paint, for example
- glow (color): light that is a picture, beside the lamps: every place is lit as bright and in the colour this picture has there, from the side where it gets brighter. So a thousand sparks drawn as soft dots (a Render Points on "glow"), a neon word with a Blur or a film light the relief around them. It casts no shadows
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)
- light (color)
- shadow (mono) "mask"

## Sliders (name = start value, range)
- depth = 3 (0 to 30): how high white stands above black, in % of the canvas height: higher gives longer shadows
- bump = 1 (0 to 8): how strongly the slopes catch the light, apart from the shadows
- grid = "full" (one of fine | full | half): the resolution of the heights and the shadows: fine shows the hairs of a brush and costs four times as much, half is four times cheaper and softer
- angle = -135 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above the canvas, -135 from the top left
- elevation = 35 (1 to 90): how high the light stands, in degrees: low gives long shadows
- intensity = 1.3 (0 to 10): how bright
- softness = 0.3 (0 to 1): the size of the light: larger gives softer shadows
- shadow = 0.85 (0 to 1): how dark the cast shadows are: 0 is none
- lean = 1 (0 to 8): for the light of "glow": how low it comes in away from its bright places. 0 is from straight above everywhere, more shows the relief
- specular = 0.3 (0 to 3): how strong the gloss is: the reflection of the lamps
- rough = 0.4 (0.05 to 1): low is a small sharp gloss, high a wide dull one
- sky = 0.25 (0 to 3): soft light from everywhere, so shadows are not black
- tint = [0.75,0.85,1] (a list of 3): the colour of the sky light
- occlusion = 0.8 (0 to 1): how much less sky light reaches a place that lies low between higher parts
- reach = 24 (1 to 200): how far around a place the occlusion looks, in pixels
- tone = "off" (one of off | film | true | open): how the light becomes a picture, the same as on a Shade. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip
- exposure = 0 (-8 to 8) [only when tone is film or true or open]: the light of this node brighter or darker, in stops: +1 is twice the light

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"tone":"film","sky":0.07,"intensity":1.6}

## Used in (8, the recipes and the smallest first)
- recipe "Paint with the mouse"
- recipe "Bevel"
- recipe "Dry mud"
- recipe "Ice that grows over a logo"
- recipe "Fireflies"
- recipe "A thousand sparks light a wall"
- example "Light: cut shapes under a lamp that follows the pointer"
- example "Worn type: embossed letters whose paint chips off the rims and whose feet gather dust, from the height of the text"
