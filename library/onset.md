# onset: Onset
Shelf: Input

A tick when something starts: a drum hit, a note, a sudden rise. "hit" is the seconds since the last one, as the "click" of a Pointer, so an Envelope, a Keys on "time" or a Counter react to it at once; "count" is how many there were. Wire "audio" of an Audio In into it, or any number into "source": then it ticks where that number rises much faster than it usually does (the speed of the mouse, a Band). With sound, "drum" picks one drum out of the music: only the kicks, the claps and snares, or the hi-hats, so three Onsets on one Audio In move three things. On "any", "low" and "high" say which frequencies it listens to. The ticks are shown in the Audio view.

## In
- audio (audio): the sound: the "audio" of an Audio In
- source (any): or a number: it ticks where it rises hard
- no slider takes a wire

## Out
- hit (value) "event"
- count (value)

## Sliders (name = start value, range)
- drum = "any" (one of any | kick | clap | hi-hat): with sound: which drum it ticks at. "clap" is a snare as well; "any" is everything that starts between "low" and "high"
- low = 20 (20 to 20000) [takes no wire]: the lowest frequency it listens to, in Hz
- high = 20000 (20 to 20000) [takes no wire]: the highest frequency it listens to, in Hz
- sensitivity = 0.5 (0 to 1) [takes no wire]: how small a rise still counts: 1 finds the softest hits
- gap = 0.1 (0 to 2) [takes no wire]: seconds that at least lie between two ticks
