# playsound: Play Sound
Shelf: Input

Plays a short sound every time "source" fires: the click of a Button, a cue of a Director, an Event, the "hit" of Point Hits. "sound" is one made in the browser (blip, pop, chime, thud, tick) or a sound file. "pitch" sets it higher or lower in semitones, and "vary" moves each one by up to so many semitones up or down, so a quick row does not sound the same every time; the same round sounds the same. It sounds only while the work plays live, once per step: not when you scrub back, not in a render. A browser lets a page make sound only after a click in it. For sound that plays along with the timeline (music under a montage), use an Audio In.

It has memory: it keeps something from one step to the next, so a picture depends on every step before it and a graph with it plays from the start (a jump back steps again from 0).

## In
- source (any) "event": the event that plays it: an age that falls back to 0 (a click), or a level with mode "level"
- every slider with a number, as "p:<name>"

## Out
- out (value)

## Sliders (name = start value, range)
- sound = "pop" (one of blip | pop | chime | thud | tick | file): what it plays: a sound made in the browser, or "file"
- src = "" (text): the address of a short sound file, or choose one (mp3, wav, ogg, m4a or flac)
- volume = 0.6 (0 to 1): how loud, 0 to 1
- pitch = 0 (-24 to 24): higher or lower, in semitones (12 is an octave)
- vary = 2 (0 to 12): each time up or down by at most so many semitones; 0 is always the same
- seed = 1 (0 to 1000): another row of pitches for "vary"
- mode = "event" (one of event | level): "event": every click on "source" plays. "level": when the number on "source" rises past 0.5

## Used in (3, the recipes and the smallest first)
- recipe "A sound on a click"
- example "A game of points: catch as many lime sparks as you can in 20 seconds with the mouse or a finger; every catch pops"
- example "A game of dodging: run with the arrows or A and D, jump with space, three hits and it is over; the camera shakes at every hit"
