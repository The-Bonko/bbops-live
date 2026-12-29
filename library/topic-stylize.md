# Stylize

## Recipes (small graphs to begin from)
- "Highpass": The picture minus its Blur keeps only what is finer than the "radius" of the Blur; the Math adds 0.5, so flat is mid grey.
- "Text that glows": The letters are lime on a deep blue (Blend, by the shape of the text), and only what is brighter than "threshold" of the Glow shines out: the …
- "Brush strokes along a photo": An Edge Flow reads which way the lines of the photo run, also between them.
- "Pixel sort along the picture": An Edge Flow says which way the lines of the photo run, and the Pixel Sort takes that as its "direction": every patch sorts its own way, so the …
- "Letters that melt together": The letters come in from apart, one after another.
- "Something that follows the mouse": The place of the Pointer is the place of the Shape, and a Glow lies around it.
- "Moves to the music": The bass the microphone hears makes the Shape grow.
- "Outlines": Only the edges of a shape or a text, with a little glow.
- "A picture as letters": Every cell of the picture becomes a letter: dense where it is bright.
- "A newspaper print": The darker a place, the larger the dot.
- "A picture in two colours": Two or a few levels per colour, and a pattern that hides the steps.
- "Time that smears": The left of the picture shows now, the right a second ago: whatever moves is smeared like a wave.
- "Lines of a map": Lines where a noise has a round value, every fifth one thicker.

## Nodes (inputs -> outputs)
- quantize: Quantize (source, mask -> out as its input). Rounds values to a number of steps between 0 and 1: 2 levels is black and white, 4 gives four greys.
- dither: Dither (source, mask -> out color). Gives a picture only a few values per channel and hides the steps with a pattern: from 2 levels (black and white, or the two colours of "duotone") …
- blur: Blur (source, drive, mask -> out as its input). Softens the input.
- sharpedge: Sharp Edge (source, mask -> out mono). Cuts a soft mask at a level, with an edge one pixel of the screen wide: where it is above "level" it is 1, below it 0.
- hatch: Hatch (source, mask -> out color). Draws a picture with lines of ink, as with a pen: the darker a place, the more layers of lines cross over it ("layers", up to four, each at its own …
- ascii: ASCII (source, mask -> out color). Draws a picture as letters, one for every cell: a dense one where it is bright, an empty one where it is dark.
- halftone: Halftone (source, mask -> out color). Prints a picture with dots, as a newspaper does: the darker a place, the larger the dot.
- filmfinish: Film Finish (source, mask -> out color). Finishes a picture as film, a tape or an old screen would show it: grain, dust, a split of the colours, the wobble and colour bleed of a tape, …
- pixelsort: Pixel Sort (source, direction, mask -> out color). Puts the pixels along a line in order of brightness, in every stretch that lies between "from" and "to": the bright parts of a picture melt into …
- pixelstretch: Pixel Stretch (source, mask -> out color). Pulls pixels out into stripes.
- wetglass: Wet Glass (source, wipe, water, mask -> out color, height mono, wet mono). Rain on a window in front of the picture: drops land and stay, and where enough water comes together a drop starts to run, each at a speed of its own.
- holo: Holo (source, height, mask -> out color). Makes a picture a hologram.
- timefield: Time Field (source, field, mask -> out color). Every place shows the picture from its own moment: the field says how far back, from now (0) to "depth" seconds ago (1).
- slitstrip: Slit Strip (source, mask -> out color). Keeps one line of the picture every step and lays the lines side by side: along one way the picture is time, along the other the line.
- contourlines: Contour Lines (source -> lines mono, level mono, distance mono). Draws the lines of a map: where the field has a round value (every 0.1, say), a line with a width in pixels.
- vectorblur: Vector Blur (source, flow, mask -> out as its input). Smears a picture along a "flow": every place is drawn out over the way it moves while the shutter is open.
- colorregions: Color Regions (source, mask -> out color). Snaps every place to the nearest pair of colours of a palette, so a blur between two colours becomes the edge between them, and nothing in between …
- glow: Glow (source, mask -> out color). The glow around bright parts, as a lamp or a screen has it: everything brighter than "threshold" shines out over "radius".
- timevolume: Time Volume (source -> out volume). Stacks the last moments of a picture into a block in space: now in front, the oldest moment at the back.
- dropshadow: Drop Shadow (picture, height -> out color, shadow mono). A soft shadow under every thing in a picture, as the light throws it: letters, pieces, shapes.
- rainglass: Rain on Glass (source, wipe, water -> out color). Rain on a window in front of the picture, made of blocks: drops land and stay, and where the rain has made a drop heavy enough for the glass under …
- hologram: Hologram (source, height -> out color). A picture as the light of a projector in the air, made of blocks: one tint, lines that run, red and blue a little apart, an edge that glows, flicker …

## Examples (larger; the nodes in them)
- "Water: waves that meet and run through each other": shape, pointer, math, distance, wave, contourlines, ramp
- "Light: cut shapes under a lamp that follows the pointer": shape, math, blur, rampgen, pointer, lightsrc, lightcast
- "The music as a landscape of lines": audioin, spectrum, blur, pattern, math, effector, renderlines
- "Rain on a window: drops run, the glass mists over": image, pointer, wetglass
- "Rain on a window, made of blocks: drops are born on the peaks the rain makes": image, pointer, rainglass
- "A word in the air as a hologram": text, pointer, holo, glow
- "A word in the air as a hologram, made of blocks": text, pointer, hologram, glow
- "Foil letters of blocks that shine as the pointer moves over them": text, noise, pointer, hologram
- "Foil letters that shine as the pointer moves over them": text, noise, pointer, holo
- "HTML: an info panel of your own HTML and CSS, on a living ground": noise, ramp, lfo, pagein, html, blur, colour, mix
- "Slit Strip: one line of a picture, kept every step, as a picture of time": colour, shape, mix, text, blend, slitstrip
- "Near the mouse: one Falloff read per pixel by a Warp, a Blur and a Glow": text, pointer, falloff, noise, warp, blur, ramp, glow
- "Hatch: the coral drawn in crossing lines of ink": shape3d, volumenoise, volumecombine, cameraview, volumesurface, lightsrc, shade, hatch
- "Pour: orange and lime liquid that pours over two lavender letters and runs off them in thin threads, on ink": text, blur, shape, noise, math, colour, mix, fluid2d, blend
