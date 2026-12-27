# Dynamics

## Recipes (small graphs to begin from)
- "Differential growth": A ring of points in a Points block that grows: Point Insert puts a new point in every piece longer than "longest", Point Neighbours keeps the points …
- "Flock": Every point looks at the points near it (Point Neighbours): it goes to their middle, turns the way they go and keeps some room.
- "Cards you can grab and throw": Every card is a point in a block, laid out by a Point Pattern; the Text with its rows of the Table in "data" goes into "type" of the Render Type, …
- "It rests, and wakes when touched": The words drift on a stream (Point Noise) and away from the mouse (Point Force on the flow of the Pointer).
- "Click and they fall into place": Loose, the words drift on a stream.
- "Words that breathe and lean": Only drawn, so it costs nothing and the points stay where they are: every word sways slowly on its own ("breathe", in pixels), leans towards the …
- "It spreads from point to point": A Point Attribute gives one point in every few hundred a 1 under the name "hot".
- "Particle life": Four kinds of points, and every kind follows or flees every other by a rule dealt by chance ("kinds" of the Point Neighbours).
- "A floor that falls where you click": Every tile is a point in a Points block.
- "Burst from the click": A click starts the Envelope, and its blow goes into "pull" of the Point Force as a negative number, at the place you clicked: the points fly away …
- "Letters that bounce off a shape": Every letter of the Text is a point that falls.
- "Letters that break where you click": The letters themselves cut into pieces: Cells to Points keeps every cell of the Cellular Noise that has any part in a letter, and Render Cells draws …
- "Trails of light": Every point of a Points block draws the way it has come.
- "A picture that breaks into pieces": Shards of a Cellular Noise blow away one after another and fly back.
- "Glass that breaks and falls": A click cracks the pane, and then the pieces of the Cracks fall, from the middle outwards.
- "Points that gather round the mouse": A few thousand points drift in a curl of noise (the "noise" of the Point Force), and its "pull" draws them to the place of the Pointer; "push" is …

## Nodes (inputs -> outputs)
- pointsbegin: Points Begin (source, mask, colour -> out points). The start of a block for points: points that remember where they are.
- pointsend: Points End (points -> out points). The end of a block for points.
- pointforce: Point Force (points, force, mask, volume -> out points). Pushes points, between Points Begin and Points End: a steady push (gravity, wind), a push read from a picture at the place of each point ("force"), …
- pointcollide: Point Collide (points, distance, mask, volume -> out points). Keeps points out of a shape, or inside it, between Points Begin and Points End.
- pointtarget: Point Target (points, target, mask -> out points). Brings every point to a place of its own, between Points Begin and Points End.
- rendertype: Render Type (points, type, move, camera -> out color, mask mono). Draws the letters of a Text on their points: every letter stands where its point is, with the size, the turn and the colour of that point.
- renderpoints: Render Points (points, stamp, camera -> out color, surface surface, depth mono, normal color, thickness mono, motion vector, id mono). Draws points as a picture: every point a dot of its own size and colour.
- cachein: Cache In (nothing -> out points). A simulation that was worked out somewhere else, played back from a file: a .bbcache, with every picture of the simulation in it.
- cellpoints: Cells to Points (cells, colour, mask -> out points). Gives every cell of a pattern a point in its middle, as large as the cell.
- rendercells: Render Cells (points, cells, source, back -> out color). Draws the pieces of a picture on the points of a Cells to Points: every point carries the piece that belongs to its cell, wherever it goes, with its …
- holdtogether: Hold Together (points, shape, volume, mask, links -> out points, hangs value). Keeps the points of a strand at their distance from each other, between Points Begin and Points End, so a row of points hangs and swings as a hair …
- pointgrab: Point Grab (points, pos, press, camera -> out points). Takes hold of the points under the pointer when it goes down, between Points Begin and Points End.
- pointinsert: Point Insert (points -> out points). Between Points Begin and Points End: wherever two points after each other on a line are further apart than "longest", a new point comes in the …
- pointneighbours: Point Neighbours (points -> out points). Lets every point take something from the points within "reach" of it.
- pointrelax: Point Relax (points, distance, volume -> out points). Keeps points apart: every point moves away from the points that are closer to it than "distance".
- links: Links (points -> out points). Joins points in pairs: every point to the next one, to one hub, to the rows a column of a Table names, or to its nearest neighbours.
- linklines: Link Lines (points, links -> out points). Draws the links of a Links node between points as they are now: for every link a row of points along a curve from one point to the other, which a …
- pointrelease: Point Release (points -> out points). Holds points at their home, without speed, between Points Begin and Points End, until their moment comes: "time" after "after" seconds, one after …
- piecepoints: Piece Points (points -> out points). One point for every piece: its first, middle or last row, so you can draw a letter on one point of a Letter Points, or hang something at the end of …
- letterpoints: Letter Points (letters, shape -> out points). Fills every letter of a Text with points that carry the number of the letter ("piece"), for a Hold Shape that keeps each letter whole between Points …
- renderlines: Render Lines (points, camera -> out color, surface surface). Draws points as lines that run through them, from each point to the next.
- pointplace: Point Place (points, places -> out points). Puts every point where the point of "places" with the same row stands; its size, colour and the rest stay its own.
- swatchgraph: Swatch Graph (pos, press -> out color, points points). A graph that falls: every row of the table is a disc with its label, joined by a soft wire to the row that "to" names (counted from 1, 0 is none).
- fallingboxes: Falling Boxes (pos, press -> out color, points points). Boxes that fall, tumble and pile up, and in Play you can take one with the mouse and throw it.

## Examples (larger; the nodes in them)
- "Points with memory: a picture that lets go": image, pattern, pointsbegin, noise, compare, pointforce, invert, pointtarget, pointsend
- "Points with memory: a crowd that makes room": pattern, pointsbegin, pointfield, pointforce, pointer, shape, lfo, math, distance
- "Kinetic type: letters that let go and come back": text, lfo, pointsbegin, pointforce, pointtarget, pointsend, math, rendertype
- "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again": audioin, beat, math, pattern, pointsbegin, stagger, pointforce, pointtarget, pointsend
- "Type your name: letters that fill the screen": text, stagger, rendertype
- "Points that draw the way they have come, in ink": pattern, pointsbegin, pointforce, pointsend, pointtrail, renderlines
- "Letters full of balls: they bump into each other": text, monosdf, pattern3d, pointsbegin, lfo, pointforce, pointrelax, pointsend, renderpoints
- "LOUDER: rows of type that swell with the music": audioin, text, pointattribute, rampgen, kernel, rendertype
- "Link map: point at a name and what it is wired to lights up; the wheel zooms, a drag moves the map": table, text, pattern, links, view, pointer, linkfocus, transform, pointstyle
- "Own cards: a card written in HTML and CSS, that shows less when it is small and lights up with what it is wired to": table, text, pattern, links, view, pointer, linkfocus, transform, pointstyle
- "Plexus: drifting points, linked to their nearest as they move, with faint triangles; move the mouse through it": pattern, pointsbegin, pointer, pointforce, pointcollide, pointsend, links, linklines, renderlines
- "Cracks: break through a palette of glass": shape, button, toggle, math, pointer, hold, counter, rampgen, noise
- "Boxes that fall, tumble and stack up": fallingboxes, colour, blend
- "A photo that cracks and falls in a heap of shards": image, cracks, cellpoints, pointsbegin, pointforce, shape, pointrelax, pointrelease, pointcollide
- "A mobile: discs that hang from one hook": swatchgraph, colour, blend
- "The library as a graph that falls: groups and their nodes": swatchgraph, colour, blend
- "A word that falls apart into letters": text, letterpoints, pointsbegin, pointforce, pointgrab, shape, pointrelease, pointcollide, pointrelax
- "Motion blur: points in a curl": pattern3d, pointsbegin, pointforce, pointsend, pointstyle, cameraview, renderpoints
- "Type fall: words that drop to the floor and can be thrown": text, pointsbegin, pointforce, pointgrab, pointrelax, pointcollide, pointsend, rendertype, subin
- "Loose words: they rest, wake when touched, can be thrown and fall into order": text, pointsbegin, menu, pointer, math, envelope, pointforce, pattern, pointtarget
- "Swatches: the colours of the house as cards that rest, wake when touched, can be thrown and lie down in a row": table, text, pattern, pointsbegin, menu, pointer, math, envelope, pointforce
- "Type burst: a word that bursts open on the beat and springs back": text, pointsbegin, lfo, pointforce, pointtarget, pointsend, rendertype, subin
