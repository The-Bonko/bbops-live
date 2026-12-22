# dilate: Dilate Erode
Shelf: Filter

Makes the bright parts wider ("dilate") or narrower ("erode"). It looks at about fifty places around every place, so put a Cache in front of it when its input is a long chain. "drive" changes the radius per place.

## In
- source (any): what to make wider or narrower
- drive (mono): how much of the radius, per place: white is all of it, black none (see "drive")
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (as its input)

## Sliders (name = start value, range)
- mode = "dilate" (one of dilate | erode): make the bright parts wider, or narrower
- radius = 12 (0 to 200): how far, in pixels
- drive = 1 (-2 to 2): how strongly the input "drive" steers "radius": 0 is off, 1 is "radius" times drive, negative turns it around
