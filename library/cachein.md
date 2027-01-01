# cachein: Cache In
Shelf: Points

A simulation that was worked out somewhere else, played back from a file: a .bbcache, with every picture of the simulation in it. Write one from Houdini, NVIDIA Warp or code of your own with tools/makecache.mjs (from .ply or .npy files, one per picture) or tools/cache/bbcache.py. The points come out as plain points, so every node for points works on them: a Camera and a Render Points to see them, a Points block to let them go on from where the cache is, a Points to Volume for light and shadow. It follows the timeline and blends between two pictures of the file, so it scrubs and renders exactly, however heavy the simulation was. The cache stands in the middle, as large as "size". A chosen file stays in this browser, as a film does.

## In
- nothing
- every slider with a number, as "p:<name>", but start, speed

## Out
- out (points)

## Sliders (name = start value, range)
- src = "" (text): the address of a .bbcache, or choose a file
- start = 0 (-3600 to 3600) [takes no wire]: the second of the timeline at which the cache begins. Before it the first picture stands still
- speed = 1 (-8 to 8) [takes no wire]: 1 is as it was written, 0.5 half as fast, 0 holds it still. Between two pictures of the file the points go in a straight line
- end = "hold" (one of hold | loop | swing): after the last picture: stay on it, start again, or run back and forth
- x = 50 (-100 to 200): the middle, in % of the canvas width
- y = 50 (-100 to 200): the middle, in % of the canvas height
- z = 0 (-400 to 400): the middle, in % of the canvas height: above 0 is towards you, below 0 behind the canvas
- size = 80 (1 to 800): how large the cache is: the longest side of the box around all its pictures, in % of the canvas height
- turn = 0 (-180 to 180): around the upright axis, in degrees
- tilt = 0 (-180 to 180): forwards or backwards, in degrees
- dot = 1 (0 to 20): how large the points are, in times what the file says. A file without sizes has points of 1/250 of its box
- points = "target" (one of target | 4096 | 16384 | 65536 | 262144 | 1048576): how many points at most. A cache with more is thinned evenly, one with fewer leaves rows empty. "target" follows the target of the project: Web 65536, Desktop 262144, Render 1048576

## Used in (1, the recipes and the smallest first)
- example "Cache: two galaxies, worked out once"
