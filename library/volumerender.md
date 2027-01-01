# volumerender: Volume Render
Shelf: Volume

Shows smoke: the density of a volume, lit by lamps that shine into it and weakened by the smoke in between, so a cloud has a light and a dark side. Wire a Cloud (or a Cache behind it) into "volume", and a Light. A solid volume looks like thick smoke in its shape. Only what lies in the box (the tab Box) is seen. Wire the depth of a Volume Surface or a Render Points into "depth" and its picture into "behind", and things stand in the smoke.

## In
- volume (volume): the volume whose density is shown
- behind (color): the picture behind the smoke, and of what stands in it (see "depth")
- depth (mono): how far what stands in the smoke is from the camera, in pixels: smoke behind it is not seen. Made with the same camera
- glow (volume): the light of many points, gathered in space: a Light Gather. Sparks then light the smoke they fly through, without shadows
- world (volume): solid shapes that keep the light from the smoke behind them: the volume of what stands in it. Give a Shade the same in its "world", and this smoke in its "smoke"
- camera (camera): a Camera (or a Camera Blend) to look through; without one you look straight from the front
- light (light): a Light, or a row of Lights. Nothing wired: the default light of this node
- every slider with a number, as "p:<name>", but width, height, depth

## Out
- out (color)
- smoke (color)
- depth (mono) "depth"

## Sliders (name = start value, range)
- show = "lit" (one of lit | density): "lit" is smoke in the light; "density" shows only how much smoke there is, in white
- density = 3 (0 to 200): how quickly the smoke closes: at 1, a tenth of the canvas height of full smoke lets about a third of the light through
- colour = [0.9,0.9,0.92] (a list of 3): the colour of the smoke
- shadow = 1 (0 to 4): how much the smoke keeps light from the smoke behind it: 0 is no shadow, 1 is as dense as it looks
- scatter = 0.25 (0 to 1): how much of the light bounces on inside the smoke, which softens its shadow: 0 is dark soot, 1 a bright cloud
- bounces = "simple" (one of simple | spread | octaves): how light bounces on inside the smoke. "simple" only lifts the shadows by "scatter". "spread" lets the light really travel from puff to puff: the lit side of a cloud lights its own shadow side and the smoke behind it, as far as "scatter" lets it. "octaves" adds the light that bounced two, three and four times, each reaching deeper and less to one side: thick smoke stays bright inside and its edge glows against the lamp, as clouds do. "scatter" says how much of it there is, 0 is soot. It costs no box of its own
- spread = 1 (0 to 10): for "spread": how bright the light is that came by way of other smoke
- forward = 0.2 (-0.9 to 0.9): where the smoke sends the light: above 0 it glows when the lamp is behind it, below 0 when the lamp is behind you, 0 is every way the same
- environment = [0.55,0.7,1] (a list of 3): the colour of what is all around
- ambient = 0.12 (0 to 3): soft light from all around, so the dark side is not black
- sky = "off" (one of off | on): "on" lets the smoke keep the light from all around out of itself: the folds and the inside of a cloud go dark, the edge stays soft. With it "ambient" can go much higher. "off" is the same light everywhere
- glow = 2 (0 to 200): how bright what is hot glows. It needs a volume that is hot: a Smoke 3D with "heat" on
- glowLight = 1 (0 to 20): how much the glow lights the smoke around it: a flame in a cloud lights the cloud from inside. 0 is the glow alone
- glowColour = [1,0.42,0.1] (a list of 3): the colour of the glow at a heat of 1. Cooler is darker and deeper, hotter goes towards white
- tone = "off" (one of off | film | true | open): how the light becomes a picture, the same as on a Shade. "film" adds the lamps up as real light and rolls off what is too bright, as film does; "true" does that too but leaves colours as you picked them up to near white; "open" lets what is brighter than white through, for a Glow with a Tone Map behind it (set "light" there to linear). "off" adds up the colours of the screen, as older graphs do: bright parts clip
- exposure = 0 (-8 to 8) [only when tone is film or true or open]: the light of this node brighter or darker, in stops: +1 is twice the light
- angle = -150 (-180 to 180): where the light comes from, in degrees: 0 is from the right, -90 from above, -135 from the top left
- elevation = 20 (1 to 90): how far the light stands in front of the canvas, in degrees: 90 shines from where you look
- intensity = 1.5 (0 to 10): how bright
- steps = "64" (one of 32 | 64 | 128 | 256): how many steps a ray takes through the box. Too few shows layers in the smoke
- lightGrid = "48" (one of 32 | 48 | 64 | 96 | 128): how many cells the box has each way for the light in the smoke: more gives sharper shadows, and eight times the work for twice the number
- dither = "off" (one of off | on | settle): "on" starts every ray a little further than its neighbour, so the layers that too few steps leave in thin smoke become a fine grain. A Glow or a Depth of Field behind it takes the grain away. "settle" does the same, and a picture that stands still (the timeline is paused) loses that grain within a second: it is drawn again and again, and the pictures are added up. While it plays, and in a Render, it is as "on"
- grain = "white" (one of white | blue) [only when dither is on or settle]: the grain of "dither": "blue" spreads it evenly, so it is finer and settles in fewer pictures; "white" clumps a little, as older graphs have it
- grid = "full" (one of fine | full | half): how fine the smoke is worked out; "fine" is twice as fine as the grid of the canvas (four times the work)
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"tone":"film","dither":"settle","grain":"blue"}

## Used in (5, the recipes and the smallest first)
- recipe "Sparks in smoke"
- example "Volumes: a fire, and the smoke it leaves"
- example "Fog and smoke: a cloud that drifts through the beams and cuts them"
- example "Sweep: a figure that waves its arms through smoke and a cloud of sparks, and takes them along"
- example "Volumes: a glowing ball inside a dark cloud"
