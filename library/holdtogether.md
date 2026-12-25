# holdtogether: Hold Together
Shelf: Points

Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair or a cord. Put it last in the block, behind the Point Forces that pull at it. The points come from a Strands (or a Curves to Points), with "number" of the Points Begin on "as source" and "life" on 0. "stiff" brings a strand back to the shape it was made in: 0 is a loose cord, 1 is a wire. Wire the same Strands into "shape" as well when it moves: the roots then stay on it. Wire a volume into "volume" and the strands lie over it. With "as" on "sheet" the points hold together both ways, as cloth: use the points of a Point Pattern on "grid", say in "pins" where it hangs, and draw it with a Render Sheet. With "sides" on "two" it is a balloon: use the points of a Shape to Sheet. "pieces" on "collide" then keeps loose pieces, such as letters, out of each other. With "as" on "links" any two points that a Links node pairs keep their length: wire the Links into "links". "ties" makes them rods or ropes, "stretch" makes them springs, and a large point weighs more than a small one. With "as" on "shape" every piece keeps the shape it was born in (Hold Shape), so a box, a brick or a letter of points falls and tumbles as one thing: its points carry the same number "piece" (or "id"), and "stiff" at 1 is a rigid body, lower is jelly.

## In
- points (points): the points of the strands, after everything that pulls at them
- shape (points): optional: the strands at rest as they are now, point 1 to point 1. Without it that is where the points were born
- volume (volume): a shape the strands stay out of: a Shape 3D, an Extrude
- mask (mono): for a sheet with "pins" on "mask": where it is held, read at the place where each point was born
- links (points): for "links": the pairs that hold together, from a Links node
- every slider with a number, as "p:<name>", but columns

## Out
- out (points)
- hangs (value)

## Sliders (name = start value, range)
- as = "strands" (one of strands | sheet | links | shape): "strands": every point holds on to the one before it, as hair or a cord. "sheet": the points are a grid and hold on to all of their neighbours, as cloth. "links": the pairs of a Links node, wired into "links", as the threads of a graph or a mobile. "shape": every piece keeps the shape it was born in, as a box or a letter that falls
- ties = "rods" (one of rods | ropes): for "links": "rods" keep their length both ways, "ropes" only keep them from going further apart
- anchor = "none" (one of none | first | last): for "links": a point that stays where it was born, as the hook of a mobile
- sides = "one" (one of one | two): for a sheet: "two" is a closed skin: the first half of the points is the front and the second half the back, and where both start in the same place they are sewn together. A Shape to Sheet makes such points
- pressure = 1 (-5 to 20) [only when as is sheet, sides is two]: for a sheet with two sides: how hard it is blown up: 0 is empty, 1 a soft balloon, 4 a tight one. A high pressure also stretches the skin; more "rounds" stretches it less
- push = "each point" (one of each point | by area): for a sheet with two sides: how the pressure is shared out. "each point" pushes every point as hard as the next: tight folds. "by area" pushes a piece of skin as hard as it is large, as air does: choose it for a balloon that nothing holds in its place, which else pushes itself along and turns
- meet = "in space" (one of in space | in the picture): for "pieces" that collide: "in the picture" keeps them out of each other as you see them from the front, however far one lies behind the other. For flat pieces that all face you, such as letters in a heap, which else slide over each other
- brace = "off" (one of off | on): for a sheet: "on" also ties every point to the ones six and twelve further on, where the sheet between them is whole. A piece then keeps its shape under a weight, as a thick inflatable or a board, and "stiff" says how well; it costs about half as much again
- pins = "top" (one of top | top corners | corners | left | mask | none): for a sheet: where it is held. "top" is a curtain, "corners" a poster, "left" a flag, "none" lets it fall. Points wired into "shape" say where the pins are now
- breaks = 0 (0 to 4): for a sheet: a pin lets go when a hand (a Point Grab), the wind or the weight stretches the cloth by more than this part of its length: 0.05 lets go easily, 0.3 holds on; 0 never lets go. "hangs" says which part of the pins still holds, and is not below a half while a Point Grab has hold of the sheet
- stiff = 0.2 (0 to 1): how strongly a strand goes back to the shape it was made in: 0 not at all, as a cord; 1 at once, as a wire. Of a sheet it is how well it resists folds: 0 is silk, 1 is cardboard
- stretch = 0 (0 to 1) [only when as is sheet or links]: for a sheet: how far it stretches: 0 is cloth, 1 is thin rubber. On a balloon: 0 is foil that folds, 0.5 rubber that blows up round. For links: 0 is a rod or a rope, more is a spring that gives
- grip = 0.3 (0 to 1) [only when as is sheet]: for a sheet on a "volume": how well it holds on to it: 0 slides off, 1 sticks
- self = "off" (one of off | on): for a sheet: "on" keeps it from going through itself, for cloth that falls in a heap. It costs about three times as much
- pieces = "pass" (one of pass | collide | auto): for a sheet with two sides: "collide" keeps loose pieces of the skin, such as the letters of a word, out of each other. It costs about twice as much. "auto" collides on Desktop and in a Render, and passes on Web
- rounds = "20" (one of 10 | 20 | 40): for a sheet: in how many small steps a step is worked out. More is tighter: 20 for about a hundred points across, 40 for two hundred
- columns = 0 (0 to 4096) [takes no wire] [only when as is sheet]: for a sheet: how many points are beside each other. 0 finds it by itself: the columns of a Point Pattern, the points of a strand
- root = "fixed" (one of fixed | free): "fixed" keeps the first point of every strand in its place, "free" lets it go with the forces: the rest drags behind it
- most = "64" (one of 16 | 64 | 256 | 1024) [only when as is shape]: for "shape": how many points the largest piece has; more costs more. Behind that many a piece is cut off
- margin = 3 (-50 to 200): for "volume": how far they stay from it, in pixels
- longest = "64" (one of 8 | 16 | 32 | 64 | 128): how many points the longest strand has; more costs a little more. Behind the last one points are loose
