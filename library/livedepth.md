# livedepth: Live Depth
Shelf: Filter

Sees depth in a flat picture: an Image, a Film In, a Camera In or anything else. "out" is a nearness: 1 is the nearest place and 0 the furthest. It knows the proportions and not the real distance. An AI model does it (Depth Anything V2 Small), on your own video card: no picture leaves this computer. It is downloaded once, after you press the button below. It needs WebGPU. Live it runs at its own pace and shows the newest depth it has; a render waits for the depth of every picture. The depths of a film are kept in this browser, so every picture of it is worked out once.

## In
- source (color): the picture to look at
- no slider takes a wire

## Out
- out (mono) "nearness"
- picture (color)

## Sliders (name = start value, range)
- quality = "auto" (one of auto | fast | small | normal | fine): how large the picture is that the model sees; larger shows finer shapes and takes longer. "auto" starts at normal and goes down when the computer cannot keep up; in a render it is always normal
- weights = "full" (one of full | light): which file of the model: "full" is 50 MB, "light" is 19 MB and a little less precise, for a web page
- range = "steady" (one of steady | each picture): what counts as the nearest and the furthest. "steady" keeps the same measure for the whole film, so the depth does not pump; "each picture" always uses all of 0 to 1
- rate = 30 (1 to 60) [takes no wire]: how many times per second at most, live; the rest of the video card is for the picture. A render does every picture
- smooth = 0 (0 to 2) [takes no wire]: lets the depth glide, in seconds: less flicker, and it lags behind what moves
- sync = "no" (one of no | yes): for "picture": wait for the depth, so both are of the same moment. Live the picture then runs as fast as the depth does

## Used in (2, the recipes and the smallest first)
- example "Live Depth: a new lamp in the picture of your camera"
- example "Live Depth: the picture of your camera as points in space"
