# hsv: HSV Adjust
Shelf: Adjust

Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as vivid, "value" is the brightness. A number coming in is first made white. The coverage is left alone. "drive" changes the hue shift per place. It takes Points as well: then it changes the colour of every point.

## In
- source (color): the picture to colour
- drive (mono): how much of the hue shift, per place: white is all of it, black none (see "drive")
- mask (mono): where the node works: 1 is fully, 0 leaves the source as it was
- every slider with a number, as "p:<name>"

## Out
- out (color)

## Sliders (name = start value, range)
- hue = 0 (-180 to 180): degrees round the colour wheel
- saturation = 1 (0 to 2): 0 is grey, 1 leaves it, 2 is twice as vivid
- value = 1 (0 to 2): brightness: 0 is black, 1 leaves it
- drive = 1 (-2 to 2): how strongly the input "drive" steers "hue": 0 is off, 1 is "hue" times drive, negative turns it around

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"fieldat":"each"}

## Used in (2, the recipes and the smallest first)
- example "Face Tracker: fire from your eyes, and from your mouth when you open it"
- example "Face and Hand Tracker: fireworks from your eyes, your mouth and your fingertips"
