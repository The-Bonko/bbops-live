# sculpt: Sculpt
Shelf: Volume

Clay that strokes push out, carve in, smooth, inflate, pinch, flatten, groove and drag: the volume that goes in, with every stroke on it, in order. Draw them in the workspace of a Model with the Klei mode (key 2): a ring on the surface shows the brush, a drag is a stroke; A add, X carve, S smooth, I inflate, P pinch, F flatten, G groove, D drag, Shift smooths for a moment, Ctrl turns the brush round, [ and ] size it. The strokes are kept as text in "strokes", one a line, so an agent writes one as a curve (node tools/agent.mjs sculpt), and "played" turns them back to watch the sculpt being made. Without a volume in it starts from a lump of clay. It is kept in a box of cells (tab Box): a smaller box is sharper for the same work.

## In
- volume (volume): what to sculpt on: a Model, a Shape 3D or any volume. Without one it is a lump of clay as large as "lump"
- the sliders played, lump, as "p:<name>"

## Out
- out (volume)

## Sliders (name = start value, range)
- strokes = "" (text): the strokes, one a line as JSON: {"brush":"add","radius":3,"strength":0.5,"points":[[x,y,z,pressure,time], …]}, with "invert":true to turn the brush round and "mirror":"x" for both sides of the middle. The brushes: add, carve, smooth, inflate, pinch, flatten, groove, drag (from its first place to its last). x in % of the canvas width, y, z and the radius in % of the canvas height. The Klei mode and agents write it; a change needs no new build
- played = 1 (0 to 1): how much of the strokes count, in their order: 1 all of them, 0.5 the first half of their dabs, 0 none. Give it keys to watch the sculpt being made
- lump = 40 (1 to 200): without a volume in: how large the ball of clay is, in % of the canvas height
- resolution = "64" (one of 32 | 48 | 64 | 96 | 128) [only when cook is whole]: how many cells the box has each way: more is sharper, and eight times the work for twice the number. All of them are worked out again after a stroke
- most = "4096" (one of 1024 | 4096 | 16384): how many dabs at most: a stroke is a dab every quarter of its radius. Later dabs are left out
- cook = "whole" (one of whole | bricks): how the clay is worked out: "bricks" keeps only the bricks of 8 x 8 x 8 cells that the strokes reach, works out only the stroke that changed, and replays the strokes in the background when what goes in changes, while the old clay stays in sight; "whole" works the whole box out again after every change (as before 28 Dec)
- cells = "128" (one of 64 | 128 | 256 | 512) [only when cook is bricks]: with bricks: how many cells the box has each way. More is sharper; it costs memory only where the strokes are
- bricks = "4096" (one of 1024 | 4096 | 16384) [only when cook is bricks]: with bricks: how many bricks at most are kept (each 8 x 8 x 8 cells; 4096 are 24 MB a copy, and there are three). Strokes after the last that fits are left out
- pace = "16" (one of 4 | 16 | 64) [only when cook is bricks]: with bricks: how many strokes a picture a replay works out, while the old clay stays in sight (a render does them all at once)
- width = 100 (5 to 400) [takes no wire]: how wide the box is, in % of the canvas width, around the middle of the canvas. A smaller box is sharper with the same cells
- height = 100 (5 to 400) [takes no wire]: how high the box is, in % of the canvas height
- depth = 100 (5 to 400) [takes no wire]: how deep the box is, in % of the canvas height: half in front of the canvas and half behind it

Always write these in a new graph, as the studio does (the start values above are for older graphs): {"cook":"bricks"}

## Used in (1, the recipes and the smallest first)
- example "Sculpt: a face pushed into a lump of clay, stroke after stroke, and back"
