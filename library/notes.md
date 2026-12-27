# notes: Notes
Shelf: Input

Which notes sound in the music, whatever their octave: "c", "cs" (C sharp) and so on to "b" are 0 to 1, the strongest of the moment is 1. "out" is all twelve as a picture, from C on the left to B on the right. "root" is the note the chord stands on (0 is C, 11 is B), "minor" is 1 in a minor chord, and "age" is the seconds since the chord changed, as the "click" of a Pointer. Wire "audio" of an Audio In into it. It hears tones that last, so drums do not count; it is at its best with chords, a piano or a pad, and it guesses in a dense mix.

## In
- audio (audio): the sound: the "audio" of an Audio In
- no slider takes a wire

## Out
- out (mono)
- c (value)
- cs (value)
- d (value)
- ds (value)
- e (value)
- f (value)
- fs (value)
- g (value)
- gs (value)
- a (value)
- as (value)
- b (value)
- root (value)
- minor (value)
- age (value) "event"

## Sliders (name = start value, range)
- hold = 0.25 (0 to 2) [takes no wire]: seconds a tone has to last to count: longer leaves out more of a melody and keeps the chords
- release = 0.4 (0 to 4) [takes no wire]: seconds it takes to fade once it has stopped
