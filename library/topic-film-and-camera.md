# Film and camera

## Recipes (small graphs to begin from)
- "Brush strokes along a photo": An Edge Flow reads which way the lines of the photo run, also between them.
- "Pixel sort along the picture": An Edge Flow says which way the lines of the photo run, and the Pixel Sort takes that as its "direction": every patch sorts its own way, so the …
- "Datamosh": The picture is kept in a block and never drawn anew: every step it is only pushed along the way the camera picture moves (an Optical Flow into a …
- "You, in front of the words": The Body Tracker finds you in the picture of the camera and gives a "mask" that is 1 where you stand.
- "A skeleton of light": The Body Tracker gives your joints as points in the order of the lines of a body, and a Render Lines draws them.
- "A picture in dots": Ink dots lie where the photo is light, and the Contrast leaves its grey ground out.
- "Paint with your hand in front of the camera": The fingertips of a Hand Tracker are the brushes of a Living Paint.
- "A picture as letters": Every cell of the picture becomes a letter: dense where it is bright.
- "A newspaper print": The darker a place, the larger the dot.
- "A picture in two colours": Two or a few levels per colour, and a pattern that hides the steps.
- "Time that smears": The left of the picture shows now, the right a second ago: whatever moves is smeared like a wave.

## Nodes (inputs -> outputs)
- cameramotion: Camera Motion (depth, camera -> flow vector). Says for every place of a picture how fast it moves over the canvas because the camera moves, in pixels a second.
- edgeflow: Edge Flow (source -> out vector, sure mono). The direction along the lines of a picture, in every place: also in the even pieces between the edges, where a Slope says nothing.
- image: Image (nothing -> out color, mask mono). A picture as input: a file you choose, or an address.
- filmin: Film In (nothing -> out color, mask mono). A film as input: a file you choose, or an address.
- camerain: Camera In (nothing -> out color, mask mono). What the camera of this computer or phone sees, live.
- hsv: HSV Adjust (source, drive, mask -> out color). Changes a colour as hue, saturation and value: "hue" turns the colours round the wheel (in degrees), "saturation" 0 is grey and 2 twice as vivid, …
- contrast: Contrast (source, mask -> out as its input). Pushes values away from "pivot" (above 1) or towards it (below 1): the light gets lighter and the dark darker.
- filmfinish: Film Finish (source, mask -> out color). Finishes a picture as film, a tape or an old screen would show it: grain, dust, a split of the colours, the wobble and colour bleed of a tape, …
- livedepth: Live Depth (source -> out mono, picture color). Sees depth in a flat picture: an Image, a Film In, a Camera In or anything else.
- depthtonormal: Depth to Normal (depth -> out color, depth mono). Works out where a surface faces from how far away it is, so a Shade can light it.
- depthoffield: Depth of Field (source, depth, mask -> out color, sharp mono). Blurs what is out of focus, as a camera lens does: "focus" says which distance is sharp.
- opticalflow: Optical Flow (source -> flow vector, mask mono). Says for every place of a film or a camera which way the picture moves there and how fast, in pixels a second.
- cornerpin: Corner Pin (source, points, mask -> out as its input). Puts a picture in perspective, with its corners on four points: a poster on a wall, a screen in a film.
- vectorblur: Vector Blur (source, flow, mask -> out as its input). Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open.
- depthtopoints: Depth to Points (depth, source, mask -> out points). Puts a point at every place of a depth, so a flat picture stands in space: look at it through a Camera.
- handtracker: Hand Tracker (source -> points points, pos vector, tip vector, down value, click value, release value, open value, fingers value, seen value). Finds hands in a picture and gives their joints as points.
- facetracker: Face Tracker (source -> points points, pos vector, mouth value, smile value, blink value, brows value, turn value, tilt value, roll value, expression value, size value, seen value). Finds faces in a picture and gives their places as points.
- bodytracker: Body Tracker (source -> points points, mask mono, pos vector, head vector, left vector, right vector, arms value, lean value, size value, seen value). Finds people in a picture: their joints as points, and "mask" is 1 where somebody stands, so a person can be cut out, pushed into smoke or put in …
- pointtracker: Point Tracker (source, mask, points -> points points, pos vector, seen value, x value, y value, turn value, scale value, picture color). Puts points on details of a picture and keeps them there.
- blobtracker: Blob Tracker (source, mask -> points points, pos vector, seen value, count value, picture color). Finds things in a picture and gives every one a point in its middle, with its own number and the size of its box: what is bright, dark, of a colour, …
- trackedlabels: Tracked Labels (points -> out color). Puts a box with words around everything a tracker found.

## Examples (larger; the nodes in them)
- "Depth of Field: a focus that travels down a row": shape3d, volumecombine, cameraview, volumesurface, lightsrc, shade, lfo, depthoffield
- "Live Depth: a new lamp in the picture of your camera": camerain, livedepth, depthtonormal, lightsrc, shade
- "Live Depth: the picture of your camera as points in space": camerain, livedepth, depthtopoints, lfo, cameraview, renderpoints
- "Hand Tracker: a light that you hold between your fingers": camerain, handtracker, renderlines, follow, shape, glow, blend
- "Face Tracker: lines of light on your face, brighter when you open your mouth": camerain, facetracker, renderlines, glow, blend
- "Tracked Labels: a note on everything that moves": pattern, pointnoise, renderpoints, colour, blend, blobtracker, trackedlabels
- "Point Tracker and Corner Pin: a poster that sticks to a wall that moves": tiles, ramp, cornerpin, lfo, transform, pointtracker, text, colour, blend
- "Hand Tracker: paint in the air with your fingers, or with the mouse": camerain, handtracker, idlepointer, pointer, counter, shape, button, invert, math
- "Rain on a window: drops run, the glass mists over": image, pointer, wetglass
- "Rain on a window, made of blocks: drops are born on the peaks the rain makes": image, pointer, rainglass
- "A photo under water that the hand stirs, made of blocks": image, pond
- "Hand Tracker: paint over yourself with your fingers": camerain, handtracker, idlepointer, pointer, counter, shape, button, invert, math
- "Hand Tracker: paint yourself onto the paper": camerain, handtracker, idlepointer, pointer, counter, shape, button, invert, math
- "Face Tracker: fire from your eyes, and from your mouth when you open it": camerain, facetracker, pointcode, renderpoints, convert, smoke, math, rampgen, glow
- "Fingerprint: stripes that flow around a word, a period apart, splitting where the flow turns": text, edgeflow, stripes, colour, blend
- "Cobbles: rows of tiles that bend around a word, laid along the flow of its outline": text, edgeflow, tiles, ramp, blend
- "Exact shapes: seven solids, each with a material of its own, under one lamp": shape3d, volumecombine, cameraview, volumesurface, shade, depthoffield
- "A photo engraved in lines": image, convert, invert, stripes, rampgen
- "Motion blur: a camera that sweeps past": text, extrude, shape3d, volumecombine, cameraview, volumesurface, shade, cameramotion, vectorblur
