# beat: Beat
Shelf: Input

The beat of the music. "phase" goes from 0 to 1 within a beat, "beat" and "bar" count them from 0, "hit" is the seconds since the last beat (as the "click" of a Pointer) and "tempo" the beats in a minute. The tempo and the first beat are found in the file when it loads; when it is wrong, type the tempo, and move the beats with "nudge". Wire "tempo" into the tempo of a Conductor and every Drive in beats follows the music.

## In
- audio (audio): the sound: the "audio" of an Audio In
- no slider takes a wire

## Out
- phase (value)
- beat (value)
- bar (value)
- hit (value) "event"
- tempo (value)

## Sliders (name = start value, range)
- tempo = 0 (0 to 400) [takes no wire]: beats in a minute; 0 finds it in the file
- nudge = 0 (-2 to 2) [takes no wire]: moves every beat by so many seconds
- bar = 4 (1 to 32) [takes no wire]: beats in a bar

## Used in (1, the recipes and the smallest first)
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
