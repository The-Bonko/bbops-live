# viewportlook: Viewport Look
Shelf: Recipes

A fast light to work in: lamps that go with the view, darker folds and seams from the depth, and lines on the outline and the creases. No rays through the world, so it stays quick on heavy shapes and on a weak machine. Wire a surface into "surface" (a Volume Surface, a Render Mesh, a Render Points) and, for more lines, its normal and id. Its presets are Solid, Clay, Studio, Technical and Ink. Inside are a Shade on "viewport" and an Outline: press I to see them.

## In
- surface (surface): what to light: the surface of a Volume Surface, a Render Mesh or a Render Points
- normal (color): which way the surface faces (the normal of the same Render Mesh or Volume Surface): lines on its creases too
- id (mono): a number per object (the id of a Render Mesh): a line where one meets another
- light (light): the lamps of the scene, for "lamps" on "scene lights"
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- brightness = 1.2 (0 to 10): how bright the lamps that go with the view are
- fill = 0.35 (0 to 3): how much soft light comes from all around: more is flatter, less is darker on the far side
- occlusion = 0.8 (0 to 4): how dark the folds, seams and corners get
- lines = 0 (0 to 1): how strongly the outline and the creases are drawn: 0 is no lines
- width = 1.5 (0.5 to 20): how wide the lines are, in pixels
- lamps = "headlight" (one of headlight | three-point | matcap | hdri | scene lights): which lamps: "headlight" one lamp from over your shoulder, "three-point" a key, a fill and a rim, "matcap" a soft studio sphere, "hdri" the light of the room (an "around" of the Shade inside), "scene lights" the lamps wired into "light"
- ink = [0.05,0.05,0.06] (a list of 3): the colour of the lines

## Presets
- Solid: {}
- Clay: {"lamps":"matcap","brightness":1.1,"fill":0.5,"occlusion":1.4}
- Studio: {"lamps":"three-point","brightness":1.3,"fill":0.25,"occlusion":0.8}
- Technical: {"fill":0.8,"brightness":0.8,"occlusion":0.4,"lines":1,"width":1}
- Ink: {"lamps":"matcap","fill":1,"brightness":0.6,"occlusion":0.3,"lines":1,"width":3}

## Used in (1, the recipes and the smallest first)
- example "Viewport Look: a tower of extruded panels in the Technical look, its faces drawn as wire and coloured by group"
