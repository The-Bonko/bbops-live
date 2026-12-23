# Lines on their time

The Table holds the lines with the second each one starts at. Cues says which row is now, and the Text shows that one ("rows" on "one"). A row with a time and no words is a pause. Paste your own lines in the Table, or a whole LRC or SRT file as it is; wire the place of a film or a sound into "time" of the Cues to follow that.

Open it: https://bbops.live/studio/?open=recipe%2FLines%20on%20their%20time
The graph as JSON: https://bbops.live/library/graphs/recipe-lines-on-their-time.json

## Nodes
- table: Table. Rows of numbers as points: one row is one point, and its columns are numbers with a name.
- cues: Cues. Says which of a set of points is "now", by a time in seconds that each of them carries: the lines of a song, the captions of a film, the…
- text: Text. Real text on the canvas: drawn by the browser, so sharp at every size.
