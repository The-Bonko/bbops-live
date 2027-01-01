# floorshadow: Floor Shadow
Shelf: Recipes

The soft shadow of points on a floor under them or on a wall behind them, as a picture with its alpha. Wire the same points as the Render Points that draws them, and the same Camera; lay what comes out under them with a Blend. The higher a point is above the floor, the further its shadow falls, and the larger and fainter it is. Inside are a Point Code and a Render Points: press I to see them, and "Make editable" to change more.

## In
- points (points): the points that cast the shadow: the same that go into the Render Points that draws them
- camera (camera): the Camera the points are seen through; without one you look straight from the front, and only a wall makes sense
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- onto = "floor" (one of floor | wall): "floor": a plane under the points, seen through the Camera. "wall": a plane behind them, such as the paper of a poster
- at = 30 (-200 to 400): where the plane is: for a floor how far below the middle, for a wall how far behind it, in % of the canvas height
- angle = -40 (-180 to 180): where the light comes from, in degrees around
- elevation = 55 (5 to 89): how high the light stands, in degrees: low gives long shadows
- blur = 12 (0 to 200): how much larger the blot of a point gets, in pixels, a quarter of the canvas above the plane
- darkness = 0.05 (0 to 1): how dark the blot of one point is; many together make the shadow
- fade = 1 (0 to 10): how much fainter a blot gets the higher its point is above the plane

## Used in (1, the recipes and the smallest first)
- example "Points: a soft shadow on the floor under them"
