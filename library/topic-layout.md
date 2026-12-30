# Layout

Copies of one design (a block that is in a Layout more than once) differ by a rule.
Make the copies differ by a rule, beside "params": "vary": { "<slider>": { "how": "random", "from": 10, "to": 40, "seed": 1 } } (or "how": "order",
or a "list" of colours, words or numbers). A value for one copy: "copies": { "3": { "<slider>": 5 } }. "seed": 12 beside "graph" draws all chance again.
"how": "size", "field" or "age" follows the mask of the copy while it plays: several sliders that follow one of them change together.
The masks of a Layout push and flow by themselves (Motion), and its output "field" is that push as a picture.

## Nodes (inputs -> outputs)
- shape: Shape (pos -> out mono, distance mono, curves curves). A circle, box, ring, line, polygon, star, cross or gear on the canvas.
- box: Box (nothing -> out color, mask mono, distance mono). A filled rectangle with a line around it and round corners: a panel, a card or a button behind a text.
- text: Text (data, a, b, c, d -> out mono, ink color, points points). Real text on the canvas: drawn by the browser, so sharp at every size.
- image: Image (nothing -> out color, mask mono). A picture as input: a file you choose, or an address.
- filmin: Film In (nothing -> out color, mask mono). A film as input: a file you choose, or an address.
- camerain: Camera In (nothing -> out color, mask mono). What the camera of this computer or phone sees, live.
- position: Position (nothing -> uv vector, pixels vector, width value, height value, aspect value). Where on the page: "uv" runs from 0 to 1 over the window, "pixels" is in CSS pixels.
- canvas: Canvas (nothing -> width value, height value, aspect value, short value, long value, portrait value). The size of the canvas as numbers: "width" and "height" in pixels (the pixels the other sliders count in), "aspect" is the width over the height …
- html: HTML (a, b, c, d -> out mono, look color). A piece of HTML and CSS of your own, on the page as real HTML: sharp, selectable and read by a screen reader.
- crop: Crop (source, mask -> out as its input). Keeps a rectangle of the input and clears the rest.
- pointmeasure: Point Measure (points -> middle vector, low vector, high vector, width value, height value, count value). Where a set of points is, as numbers: the box around them ("low" is its left top corner, "high" the right bottom one, "middle" its middle, all three …
- pointplace: Point Place (points, places -> out points). Puts every point where the point of "places" with the same row stands; its size, colour and the rest stay its own.
- menu: Menu (places -> out points, mask mono, chosen value, scene value, opened value, switches value, click value). A menu: a list of choices, some with choices folded in under them.
- view: View (points, go -> scale value, x value, y value). The view of a flat world that is larger than the canvas: a swarm of cards, a map, a wall.
- page: Page (nothing -> the picture). What a graph that is a whole web page tells search engines and the apps a link is shared in: the title, a sentence about the page, a picture for a …
- stylemode: Style Mode (nothing -> out value). Takes everything that follows the style of the project to one of its modes, such as day or night: 0 is the style as it is, 1 is that mode, and in …
- scenes: Scenes (scene0, scene1, scene2, scene3, scene4, scene5, scene6, scene7, pattern -> out color, now value, age0 value, age1 value, age2 value, age3 value, age4 value, age5 value, age6 value, age7 value). Shows one scene out of up to 8 and goes to another with a cut, a fade or a wipe: "pick" is the number of the scene.
- layout: Layout (nothing -> mask mono, points points, x value, y value, width value, height value, field mono). Divides the canvas into masks with a name: rows, columns or a grid, all dragged on the canvas itself.
- comp: Comp (nothing -> out color, mask mono). Shows another comp of this project, as it is there: change that comp and every node that shows it changes along.
- fieldmeasure: Measure (source, mask -> covered value, mean value, highest value). How much of a field there is inside a box: "covered" is the part of it above "above" (0 to 1, 0.8 is 80%), "mean" the average value and "highest" …

## Examples (larger; the nodes in them)
- "Posters: a photo and a title of its own on every poster, and new ones keep coming in": pointer, layout, comp
- "Cards: one designed card, and every copy has its own title, number, colours and drawing": layout, comp
- "Living space: planes that make room for each other and for the mouse": layout, pointer, comp, noise, rampgen, mix, stripes, colour, blend
- "Blend Space: one word between five styles, with a block that is a joystick": pointer, layout, follow, blendspace, text, rendertype, shape, colour, mix
- "A button as a comp: one Chip, three times, each with its own label and its own state, and a title that hears them": layout, comp, director, text, colour, blend
