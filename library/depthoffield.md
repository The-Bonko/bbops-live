# depthoffield: Depth of Field
Shelf: Filter

Blurs what is out of focus, as a camera lens does: "focus" says which distance is sharp. What is blurry in front runs over what is sharp behind it, and what is blurry behind stays behind. Wire a Live Depth into "depth" for a photo or a film, or the depth of a Render Points for points.

## In
- source (color): the picture to blur
- depth (mono): a nearness (a Live Depth) or a depth in pixels (a Render Points); see "reads"
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)
- sharp (mono) "mask"

## Sliders (name = start value, range)
- focus = 0.8 (0 to 1): what is sharp: 1 is the nearest place, 0 the furthest
- focusOn = "value" (one of value | centre): "value": what "focus" says. "centre": what is in the middle of the picture is sharp, as a camera that focuses by itself: turn the camera and the focus follows what you look at. "focus" does nothing then
- blur = 60 (0 to 300): how wide the blur is, in pixels, at a place as far out of focus as near and far are apart
- sharp = 0.05 (0 to 1): how deep the part is that stays sharp around the focus
- highlights = 0 (0 to 2): lets bright spots grow into discs of light
- reads = "auto" (one of auto | nearness | depth): what comes in: a nearness (0 is far, 1 is near: a Live Depth, or any picture as a height) or a depth in pixels (a Render Points, a Fluid Surface). "auto" goes by what the wire says it is
- near = 0.7 (0.05 to 4): only for a depth in pixels: the distance that counts as nearness 1. 1 is in the canvas
- far = 1.6 (0.1 to 20): only for a depth in pixels: the distance that counts as nearness 0. 1 is in the canvas
- samples = "48" (one of 24 | 48 | 96): how many places it looks at for every pixel. The gaps between them are filled in afterwards; more gives rounder discs with a sharper rim, and costs more

## Used in (2, the recipes and the smallest first)
- example "Exact shapes: seven solids, each with a material of its own, under one lamp"
- example "Depth of Field: a focus that travels down a row"
