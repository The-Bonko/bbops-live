# Recipes

## Nodes (inputs -> outputs)
- weathering: Weathering (volume, world, camera, light -> out color, surface surface, layer mono). Rust that starts at the edges of a shape and runs down it in streaks, lit.
- studiolook: Studio Look (volume, camera, light -> out color, surface surface). Puts shapes in a photo studio: on a floor, under one soft lamp, with darker seams where they meet and a soft shadow.
- goop: Goop (points, camera, light -> out color, surface surface, volume volume). Melts points into one soft shape, lit in a studio: wire points into "points" (a Pattern, a Text to Points, the points of a simulation).
- volumetrail: Volume Trail (shape -> out volume). A moving shape leaves the way it went behind as a solid, in real 3D: wire a shape that moves into "shape" (a Shape 3D or an Extrude with an LFO on …
- grow: Volume Grow (volume, floor -> out volume). A solid that changes as time runs: coral or mushrooms grow out of it, it drips, it melts, or it is eaten away.
- letterwalk: Letter Walk (points, target, walls, time -> out points). Lets the letters of a Text walk to the places of another Text, over a grid, in straight lines and without ever touching.
- audiohub: Audio Hub (nothing -> level value, bass value, mid value, high value, hit value, phase value, tempo value, audio audio). A sound and the numbers you use most of it, at once: "level" how loud it is, "bass", "mid" and "high" three parts of it, "hit" the seconds since the …
- barchart: Bar Chart (nothing -> out color, points points). Numbers as bars, sharp at every size, with a name under each and its number on top.
- linechart: Line Chart (nothing -> out color, points points). Numbers as a line, sharp at every size, with a dot, a name and its number at each.
- ringchart: Ring Chart (nothing -> out color, points points). Numbers as parts of a ring, sharp at every size, each with its name beside it.
- litpoints: Lit Points (points, camera, surface, surface2, surface3, around -> out color, depth mono). Lights points as real grains: every point is a little ball with a lit side, that covers what is behind it and throws a shadow on the others.
- sandplate: Sand Plate (audio, hit, surface, surface2, around -> out color, points points, camera camera). Sand on a plate that rings: the grains slide to where the plate stands still, and draw its figure in the light.
- hair: Hair (points, volume, camera, push, around -> out color, points points, depth mono). Grows hair out of points, lets it swing and lights it.
- hangingletters: Hanging Letters (points, push -> out color, points points). Hangs every letter of a Text on a cord.
- cloth: Cloth (picture, gust, volume, camera, pos, press, around -> out color, points points, hangs value, depth mono). A piece of cloth with your picture on it: it hangs from pins, moves in the wind, and in Play you can take hold of it with the mouse and pull.
- balloon: Balloon (shape, picture, gust, volume, camera, pos, press -> out color, points points, depth mono). Blows up a flat shape as a balloon: wire a Text, a Shape or any mask into "shape".
- trackedlabels: Tracked Labels (points -> out color). Puts a box with words around everything a tracker found.
- shapecloner: Shape Cloner (falloff, shape, time, camera -> out color, points points). Puts one shape on many points and lets a wave run through them: every copy opens, turns and takes a colour in its own time.
- livingpaint: Living Paint (points, stencil, flow -> out color, height mono, wet mono, painted mono). A canvas that never stands still: a swarm of brushes paints on it, and so does the mouse or a finger (switch on Play in the studio).
- lens: Lens (picture, under -> out color, lens mono). Shows what a picture is made of, in a round window under the mouse: the field that drives it, a mask, the flow of a smoke.
- dropshadow: Drop Shadow (picture, height -> out color, shadow mono). A soft shadow under every thing in a picture, as the light throws it: letters, pieces, shapes.
- swatchgraph: Swatch Graph (pos, press -> out color, points points). A graph that falls: every row of the table is a disc with its label, joined by a soft wire to the row that "to" names (counted from 1, 0 is none).
- fallingboxes: Falling Boxes (pos, press -> out color, points points). Boxes that fall, tumble and pile up, and in Play you can take one with the mouse and throw it.
- edgedamage: Edge Damage (volume, mask -> out volume). Breaks pieces out of the edges of a solid: a block becomes an old stone, letters look hewn.
- plexusweb: Plexus (nothing -> out color, points points). Drifting points, each linked to its nearest within "reach" as they move, with faint triangles between three that are linked to each other.
- rainglass: Rain on Glass (source, wipe, water -> out color). Rain on a window in front of the picture, made of blocks: drops land and stay, and where the rain has made a drop heavy enough for the glass under …
