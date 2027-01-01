# audiohub: Audio Hub
Shelf: Recipes

A sound and the numbers you use most of it, at once: "level" how loud it is, "bass", "mid" and "high" three parts of it, "hit" the seconds since the last hit, "phase" and "tempo" the beat, all from 0 to 1 but the last two. "audio" is the sound itself, for more blocks behind it. Inside are an Audio In, four Bands, an Onset and a Beat: press I to see them, and "Make editable" to change more than the sliders here. From a file everything is exact; the microphone and the sound of the page are live. Select it and open the Audio view to see what it hears, and to record a take of a live sound.

## In
- nothing
- the sliders gain, as "p:<name>"

## Out
- level (value)
- bass (value)
- mid (value)
- high (value)
- hit (value) "event"
- phase (value)
- tempo (value)
- audio (audio)

## Sliders (name = start value, range)
- from = "file" (one of file | mic | page): file: a sound file, exact. mic: the microphone, live (the browser asks first). page: the sound of the page, live: an <audio> or <video> with data-live-audio, while it plays
- src = "" (text): the address of a sound file, or choose one (mp3, wav, ogg, m4a or flac)
- end = "loop" (one of loop | hold): after the end of the file: start again, or stay silent
- hear = "on" (one of on | off): whether you hear it while the timeline plays
- gain = 1 (0 to 4): every number of loudness times this: 1 gives 0 to 1
- bass = 250 (40 to 2000) [takes no wire]: the frequency in Hz where the bass ends and the mid begins
- treble = 2000 (500 to 12000) [takes no wire]: the frequency in Hz where the mid ends and the high begins
- calm = 0.15 (0 to 4) [takes no wire]: the seconds a loudness takes to fall again: longer is calmer
- sensitivity = 0.5 (0 to 1) [takes no wire]: for "hit": how small a rise still counts

## Presets
- Dance: {"bass":150,"treble":4000,"calm":0.1,"sensitivity":0.6}
- Speech: {"bass":300,"treble":3400,"calm":0.35,"sensitivity":0.3}
- Ambient: {"bass":250,"treble":2000,"calm":1.2,"sensitivity":0.15}

## Used in (1, the recipes and the smallest first)
- recipe "Moves to the music"
