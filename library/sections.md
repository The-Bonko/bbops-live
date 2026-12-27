# sections: Sections
Shelf: Input

The parts of a piece of music: intro, verse, chorus, a drop. "index" says which part it is (from 0), "age" the seconds since it began, "progress" how far it is (0 to 1), "energy" how loud the part is against the loudest. Wire "index" into the "pick" of a Scenes and every part shows another scene: a video clip. The parts are found in the file when it loads, on the beat; in the Audio view you move a border, split a part (double-click) or join two (double-click a border). Then "cuts" holds the seconds where each part begins; "auto" finds them again, "none" is one part.

## In
- audio (audio): the sound: the "audio" of an Audio In
- no slider takes a wire

## Out
- index (value)
- age (value) "event"
- progress (value)
- energy (value)

## Sliders (name = start value, range)
- cuts = "auto" (text): the seconds where a part begins (after the first, at 0), or "auto": found in the file
- amount = 0.5 (0 to 1) [takes no wire]: for "auto": more finds more parts
- least = 8 (1 to 60) [takes no wire]: for "auto": seconds a part lasts at least
