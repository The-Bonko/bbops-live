# bbops live: where everything is

A node studio for moving images and interaction in the browser. This page is the first of three layers.

A graph is plain JSON, and runs from left to right to an Output:

  { "bbopsLive": "0.1", "feature": "graph", "quality": "auto", "graph": { "format": 2, "detail": "fine",
      "nodes": { "a": { "type": "noise", "version": 2, "x": 40, "y": 40, "params": { "scale": 200 } }, "o": { "type": "output", "x": 280, "y": 40 } },
      "wires": [ { "from": ["a", "out"], "to": ["o", "source"] } ] } }

- A node whose page names a "version" needs it beside its "type"; without it that node works as an older one did.
- A slider can take a wire too: its input is "p:" and its name, such as ["a", "p:scale"].
- Mind the numbers. A signal (pointer, button, key, sound) mostly runs from 0 to 1, and a place is 0 to 100. Put
  "range": [low, high] on the wire: 0 becomes low and 1 becomes high. "delay" (seconds) and "add" are there as well.
- A wire has a type: mono (one number per pixel), vector, color, value (one number), points, curves, volume, camera, light,
  surface, cells or audio. Pictures, values and vectors go into each other by themselves; the others only fit their own kind.
- Places are in % of the canvas from the left top, sizes of a Shape in % of its height, most others in pixels.
- Letters, dots and other things that move by themselves are points: Text gives "points", nodes change them, Render Type
  or Render Points draws them. Dust, sand, snow and beads are matter, so start with Lit Points: they need a lit side and
  a shadow. A Glow is for what gives light itself, such as sparks. What has to remember (a simulation) goes between Points Begin and Points End
  (or Block Begin and Block End, for pictures). They are a pair: the Begin carries "block": "<id of its End>" beside its
  "type". Without that it forgets everything at every step.
- One design many times: a block that is in a Layout more than once (its name on several lines), and a node with that block in "in".
  Make the copies differ by a rule, beside "params": "vary": { "<slider>": { "how": "random", "from": 10, "to": 40, "seed": 1 } } (or "how": "order",
  or a "list" of colours, words or numbers). A value for one copy: "copies": { "3": { "<slider>": 5 } }. "seed": 12 beside "graph" draws all chance again.
  "how": "size", "field" or "age" follows the mask of the copy while it plays: several sliders that follow one of them change together.
  The masks of a Layout push and flow by themselves (Motion), and its output "field" is that push as a picture.
- A Text takes a font file in "file", an address beside the graph.
- "detail": "fine" beside "format" draws the picture as sharp as the screen. Without it you get 75% of the pixels, so
  letters are blurred. "finest" also works out simulations and noise finer, and costs more; "draft" is for a slow device.
- Keep what is sharp sharp: what is drawn after a Trail, a Cache or a simulation is as sharp as the screen, what goes
  through one is as soft as its grid. So put letters and shapes after them, or give them "between": "smooth" and a Sharp Edge
  after them: a soft mask from a grid, cut at one pixel of the screen. check says it when something sharp went through a grid.

The way to work:
1. Begin with a recipe or an example that looks like it, not with an empty graph.
2. Change the sliders, then add nodes. The look and the interaction should stay sliders that a person can move.
3. Make a thing once and say a movement once. What comes back is a repeat (a comp in a Layout, a Curve Duplicate, points),
   not copies of its nodes. What goes on by itself is a speed or a Drive; keys are for a moment that you choose.
4. Check it, look at it with the mouse playing, and read a wire when the picture is not what you meant.
5. The one thing a piece is about may be code of your own, when no node makes it as meant: a Kernel (a picture),
   a Point Code (points) or a Volume Code (a shape). One thing per node; give it a "title" that says what it makes, and
   write every number to tune as {name 40}, a slider with that name; "names": "ink, flow" names the inputs. The rest stays
   nodes: text, light, the pointer, sound, time. Small things are a node, so look first:
   a colour per point from a list is a Ramp on the points ("on": a number, "interpolation": "constant"); every 2nd line or
   word is a Point Attribute ("from": "every", "per": "line"); the colour of a photo at the home of a point is a Point
   Effector ("readat": "home"); Math, Remap and Ramp work on one number of every point ("on", "to"); Transform moves, turns
   and tilts points in % of the canvas, and a Math on points with "on": "y" moves them in pixels; the edges of the canvas
   are walls with Point Collide "edges"; Point Release holds points until a time or a touch; Piece Points keeps one point
   per piece or strand; the size of the canvas as a number is a Canvas; a finger that is stretched out is "stretched" of
   a Hand Tracker on "fingertips" ("bent": "lifts" lifts the brush of a bent finger); a hand that plays by itself while
   nobody touches the canvas is an Idle Pointer ("points" into a Brush, "pos" into a Shape, "idle" for a hint).
6. Before you call it done: how does it come in, what does it do while nobody touches it (an Idle Pointer), and does it fill the picture with
   large next to small? A piece that only answers the mouse looks dead until then.
7. Fold the work in one node, with the 3 to 6 sliders that matter on the outside.

## Topics
- Text: 23 nodes, 20 recipes, 19 examples
- Layout: 16 nodes, 0 recipes, 4 examples
- Noise: 7 nodes, 21 recipes, 8 examples
- Patterns: 18 nodes, 18 recipes, 9 examples
- Motion: 35 nodes, 25 recipes, 27 examples
- Particles: 39 nodes, 22 recipes, 25 examples
- Water and smoke: 18 nodes, 4 recipes, 9 examples
- Dynamics: 24 nodes, 8 recipes, 15 examples
- Cloth: 9 nodes, 0 recipes, 0 examples
- Hair and lines: 12 nodes, 0 recipes, 1 examples
- 3D: 51 nodes, 16 recipes, 46 examples
- Light: 18 nodes, 12 recipes, 12 examples
- Film and camera: 21 nodes, 11 recipes, 10 examples
- Charts and icons: 17 nodes, 4 recipes, 4 examples
- Stylize: 18 nodes, 12 recipes, 6 examples
- Recipes: 24 nodes, 0 recipes, 0 examples
- Interaction: 43 nodes, 23 recipes, 29 examples
- Everything: 279 nodes by shelf
