# audioin: Audio In
Shelf: Input

A sound file as input. "audio" is the sound itself, for the blocks that make numbers of it (Band, Onset, Beat, Sections, Spectrum); "level" is how loud it is, 0 to 1, at once. The whole file is worked out when it loads, a row for every step of 1/60 s, so scrubbing, a loop, a delay and a render are exact. You hear it while the timeline plays. A chosen file stays in this browser and is not inside the project file: on another computer you choose it again, or you give it an address.

## In
- nothing
- no slider takes a wire

## Out
- audio (audio)
- level (value)

## Sliders (name = start value, range)
- from = "file" (one of file | mic | page): file: a sound file, worked out whole, so everything is exact. mic: the microphone, live (the browser asks first). page: the sound of the page, live: an <audio> or <video> with data-live-audio, while it plays. Live there is only what came before; record a take in the Audio view to have a file of it
- src = "" (text): the address of a sound file, or choose one (mp3, wav, ogg, m4a or flac)
- start = 0 (0 to 36000) [takes no wire]: which second of the file plays at the start of the timeline
- gain = 1 (0 to 4) [takes no wire]: louder or softer: every loudness of the blocks behind it times this, and what you hear
- end = "loop" (one of loop | hold): after the end of the file: start again, or hold: silent, and the numbers stay as they were at its last moment
- hear = "on" (one of on | off): whether you hear it while the timeline plays; the numbers are the same either way

## Used in (7, the recipes and the smallest first)
- recipe "Sand on a plate"
- example "LOUDER: rows of type that swell with the music"
- example "The music as a landscape of lines"
- example "Music as the grooves of a record"
- example "Shape Cloner: a poster of shapes that opens on the beat, flies apart and stands tight again"
- example "Sand, gold and glass on music"
- example "A bevelled title cut by a tube, its front faces pushed out by the sound, moss growing on it, ready to save as a GLB"
